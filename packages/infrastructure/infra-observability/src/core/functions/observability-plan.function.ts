/**
 * Stackra file contract:
 * Purpose: `observabilityPlan(root, members)`, the telemetry plan from the root runway (`project`, the environments,
 *          `providers.sentry`, `providers.betterstack` and the `observability` section) and the members (each app's
 *          `telemetry.sentryProject`, the service keys and the jobs that send heartbeats): the OTLP destination and its
 *          log retention, one heartbeat per deployed environment and job, one heartbeat per scheduled CI workflow the
 *          runway lists (its ping URL a CI secret named in `secrets.ci`), one Sentry project per app that names one,
 *          availability and latency indicators for every service, one uptime monitor per public URL the runway lists,
 *          the public status page when the runway declares one, the alerts and notification routes with their
 *          defaults applied, and the service-level objectives the runway declares (`slos.objectives`) with their
 *          multi-window burn-rate alerts (the SRE workbook's four rows, scaled to `slos.windowDays`, never below a burn
 *          rate of 1: a slower burn never exhausts the budget, so it alerts nobody).
 * Boundary: pure: parsed runways in, a plan out. Reports every failure at once. Reads no file, resolves no `ref:` and
 *           calls no cloud; `observabilityStack` (`./node`) declares the plan's resources.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decisions 1 to 6), ADR 0171 (decisions 2 and 6), ADR 0296 (decisions 1 and 2: member
 *                     WHAT, root WHERE), ADR 0185 (decisions 1 and 3: Better Stack runs on-call and the status page).
 */
import { Enum, HTTP_SERVER_DURATION } from "@stackra/contracts";
import { RunwayEnvironment } from "@stackra/runway";
import type { RootRunway, RunwayIssue } from "@stackra/runway";

import { BURN_RATE_WINDOWS } from "#core/constants/burn-rate-windows.constant";
import { OBSERVABILITY_SCHEMA } from "#core/constants/observability-schema.constant";
import { HeartbeatKind } from "#core/enums/heartbeat-kind.enum";
import { SliKind } from "#core/enums/sli-kind.enum";
import { ObservabilityConfigInvalidError } from "#core/errors/observability-config-invalid.error";
import type { HeartbeatSource } from "#core/types/heartbeat-source.type";
import type { ObservabilityMembers } from "#core/types/observability-members.type";
import type { BurnRateAlert } from "#core/types/burn-rate-alert.type";
import type { ObservabilityPlan } from "#core/types/observability-plan.type";
import type { ServiceSli } from "#core/types/service-sli.type";
import type { SloObjective } from "#core/types/slo-objective.type";

/** The stable OpenTelemetry HTTP server histogram both indicators read (the server runtime records it). */
const HTTP_DURATION = HTTP_SERVER_DURATION.name;

/** The advised bounds of that histogram, in seconds: a latency threshold must be one of them. */
const HTTP_DURATION_BOUNDS: readonly number[] = HTTP_SERVER_DURATION.bounds;

/** The slowest burn worth an alert: below 1 the budget outlasts the window, so it never runs out. */
const MIN_BURN_RATE = 1;

/** No alerts or heartbeats on a developer machine or on pull-request previews, which live for days. */
const UNMONITORED: ReadonlySet<RunwayEnvironment> = new Set([
  RunwayEnvironment.Dev,
  RunwayEnvironment.Preview,
]);

/** `value` without float noise: `14.4`, never `14.399999999999999`. */
const exact = (value: number): number => Number(value.toPrecision(12));

/** Better Stack's shortest heartbeat period, in seconds. */
const MIN_PERIOD = 30;

/** A Sentry organization or project slug. */
const SLUG = /^[a-z0-9][a-z0-9_-]*$/;

/** A job name: kebab-case. */
const JOB_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/** The `observability.heartbeats` switch of each kind. */
const SWITCH = {
  [HeartbeatKind.Cron]: "crons",
  [HeartbeatKind.Relay]: "relays",
  [HeartbeatKind.Worker]: "workers",
} as const;

/**
 * The telemetry plan of a repository.
 *
 * @param root - the parsed root runway.
 * @param members - the app runways, the service keys and the jobs that send heartbeats.
 * @throws ObservabilityConfigInvalidError naming every invalid path, prefixed `root.`, `apps.` or `heartbeats.`: a
 *         misspelt or out-of-range `observability` key, retention or heartbeats without `providers.betterstack`, a
 *         Sentry project without `providers.sentry.org` or claimed by two apps, or a heartbeat job of an unknown
 *         service, with a bad name, a period under 30 seconds, or listed twice, an uptime entry named twice, of an
 *         environment that is not monitored, or with more than one of status codes, keyword and package, a
 *         workflow heartbeat named twice, sharing a secret with another, or whose secret the root `secrets.ci` does
 *         not list, or an objective of an unknown service, declared twice, or with a latency threshold that is not a
 *         bucket bound of the duration histogram.
 * @example
 * const plan = observabilityPlan(readRunway("runway.yaml", "root"), {
 *   apps: { web: readRunway("apps/web/runway.yaml", "app") },
 *   services: ["commerce"],
 *   heartbeats: [{ service: "commerce", kind: HeartbeatKind.Cron, name: "nightly-export", periodSeconds: 86_400 }],
 * });
 * plan.telemetry; // { hotDays: 30, coldMonths: 13 }
 */
export function observabilityPlan(
  root: RootRunway,
  members: ObservabilityMembers,
): ObservabilityPlan {
  const issues: RunwayIssue[] = [];

  const parsed = OBSERVABILITY_SCHEMA.safeParse(root.observability ?? {});
  if (!parsed.success)
    for (const issue of parsed.error.issues)
      issues.push({
        path: ["root.observability", ...issue.path.map(String)].join("."),
        message: issue.message,
      });
  // Defaults stand in for a bad section, so the checks below still report.
  const policy = parsed.success ? parsed.data : OBSERVABILITY_SCHEMA.parse({});

  const environments = Enum.values(RunwayEnvironment).filter(
    (environment) => root.environments[environment] !== undefined && !UNMONITORED.has(environment),
  );

  const services = new Set(members.services);
  const listed = new Set<string>();
  const jobs: HeartbeatSource[] = [];
  (members.heartbeats ?? []).forEach((source, index) => {
    const at = `heartbeats.${index}`;
    if (!services.has(source.service))
      issues.push({ path: `${at}.service`, message: `${source.service} is not a service member` });
    if (!JOB_NAME.test(source.name))
      issues.push({ path: `${at}.name`, message: "Expected a kebab-case job name" });
    if (!Number.isInteger(source.periodSeconds) || source.periodSeconds < MIN_PERIOD)
      issues.push({
        path: `${at}.periodSeconds`,
        message: `Expected whole seconds, at least ${MIN_PERIOD}`,
      });
    const key = `${source.service}/${source.name}`;
    if (listed.has(key)) issues.push({ path: `${at}.name`, message: `${key} is listed twice` });
    listed.add(key);
    if (policy.heartbeats[SWITCH[source.kind]]) jobs.push(source);
  });

  const betterstack = root.providers?.["betterstack"] !== undefined;
  if (!betterstack && (root.observability !== undefined || jobs.length > 0))
    issues.push({
      path: "root.providers.betterstack",
      message:
        "Log retention and heartbeats are applied through Better Stack: name the account, or drop the observability section and the heartbeat jobs",
    });

  const projects: { member: string; slug: string }[] = [];
  const owners = new Map<string, string>();
  for (const [member, app] of Object.entries(members.apps)) {
    const slug = app.telemetry?.sentryProject;
    if (slug === undefined) continue;
    const at = `apps.${member}.telemetry.sentryProject`;
    const owner = owners.get(slug);
    if (!SLUG.test(slug))
      issues.push({ path: at, message: "Expected a Sentry project slug (a-z, 0-9, - and _)" });
    else if (owner !== undefined)
      issues.push({ path: at, message: `${slug} already belongs to ${owner}` });
    owners.set(slug, member);
    projects.push({ member, slug });
  }
  const org = root.providers?.["sentry"]?.["org"];
  if (projects.length > 0 && (typeof org !== "string" || !SLUG.test(org)))
    issues.push({
      path: "root.providers.sentry.org",
      message:
        org === undefined
          ? "App members name Sentry projects, so name the organization"
          : "Expected the organization slug (public, never a ref:)",
    });

  const page = policy.statusPage;
  if (page !== undefined && !betterstack)
    issues.push({
      path: "root.providers.betterstack",
      message: "The status page is served by Better Stack: name the account",
    });
  for (const environment of page?.environments ?? [])
    if (!environments.includes(environment))
      issues.push({
        path: "root.observability.statusPage.environments",
        message: `${environment} is not a monitored environment of this runway`,
      });

  const uptimeNames = new Set<string>();
  policy.uptime.forEach((target, index) => {
    const at = `root.observability.uptime.${index}`;
    if (uptimeNames.has(target.name))
      issues.push({ path: `${at}.name`, message: `${target.name} is listed twice` });
    uptimeNames.add(target.name);
    if (!environments.includes(target.environment))
      issues.push({
        path: `${at}.environment`,
        message: `${target.environment} is not a monitored environment of this runway`,
      });
    const checks = (["expectedStatusCodes", "keyword", "package"] as const).filter(
      (key) => target[key] !== undefined,
    );
    if (checks.length > 1)
      issues.push({
        path: `${at}.${checks[1]}`,
        message: `A monitor checks one of status codes, a keyword or a package, not ${checks.join(" and ")}: keep one`,
      });
  });

  // The ping URL reaches the workflow only through the secrets path, by a name the runway declares (ADR 0173).
  const ciSecrets = new Set(root.secrets?.ci ?? []);
  const workflowNames = new Set<string>();
  const workflowSecrets = new Set<string>();
  policy.heartbeats.workflows.forEach((beat, index) => {
    const at = `root.observability.heartbeats.workflows.${index}`;
    if (workflowNames.has(beat.name))
      issues.push({ path: `${at}.name`, message: `${beat.name} is listed twice` });
    workflowNames.add(beat.name);
    if (workflowSecrets.has(beat.secret))
      issues.push({
        path: `${at}.secret`,
        message: `${beat.secret} already holds another ping URL`,
      });
    workflowSecrets.add(beat.secret);
    if (!ciSecrets.has(beat.secret))
      issues.push({
        path: `${at}.secret`,
        message: `${beat.secret} is not listed in the root secrets.ci`,
      });
  });

  const objectiveServices = new Set<string>();
  policy.slos.objectives.forEach((objective, index) => {
    const at = `root.observability.slos.objectives.${index}`;
    if (!services.has(objective.service))
      issues.push({
        path: `${at}.service`,
        message: `${objective.service} is not a service member`,
      });
    if (objectiveServices.has(objective.service))
      issues.push({ path: `${at}.service`, message: `${objective.service} is listed twice` });
    objectiveServices.add(objective.service);
    const thresholdMs = objective.latency?.thresholdMs;
    if (thresholdMs !== undefined && !HTTP_DURATION_BOUNDS.includes(thresholdMs / 1000))
      issues.push({
        path: `${at}.latency.thresholdMs`,
        message: `Expected a bucket bound of the duration histogram: ${HTTP_DURATION_BOUNDS.map((bound) => exact(bound * 1000)).join(", ")}`,
      });
  });

  if (issues.length > 0) throw new ObservabilityConfigInvalidError("the telemetry runways", issues);

  const objectives: SloObjective[] = policy.slos.objectives.flatMap((objective) => [
    ...(objective.availability === undefined
      ? []
      : [
          {
            service: objective.service,
            kind: SliKind.Availability,
            metric: HTTP_DURATION,
            target: exact(objective.availability / 100),
            thresholdSeconds: null,
          },
        ]),
    ...(objective.latency === undefined
      ? []
      : [
          {
            service: objective.service,
            kind: SliKind.Latency,
            metric: HTTP_DURATION,
            target: exact(objective.latency.percent / 100),
            thresholdSeconds: exact(objective.latency.thresholdMs / 1000),
          },
        ]),
  ]);
  const windowHours = policy.slos.windowDays * 24;
  const burnRateAlerts: BurnRateAlert[] = objectives.flatMap((objective) =>
    BURN_RATE_WINDOWS.map((row) => {
      // A short window scales a row below 1 (the 3d row of a 28-day window is 0.93): such a burn never spends the
      // whole budget, so the row is held at 1 and spends what a burn of 1 spends over its long window.
      const scaled = (row.budgetSpent * windowHours) / row.longHours;
      const burnRate = exact(Math.max(MIN_BURN_RATE, scaled));
      return {
        service: objective.service,
        kind: objective.kind,
        severity: row.severity,
        burnRate,
        threshold: exact(burnRate * exact(1 - objective.target)),
        budgetSpent: scaled >= MIN_BURN_RATE ? row.budgetSpent : exact(row.longHours / windowHours),
        longWindow: row.longWindow,
        shortWindow: row.shortWindow,
      };
    }),
  );

  const slis: ServiceSli[] = members.services.flatMap((service): ServiceSli[] => [
    {
      service,
      kind: SliKind.Availability,
      metric: HTTP_DURATION,
      goodWhen: "http.response.status_code < 500",
    },
    { service, kind: SliKind.Latency, metric: HTTP_DURATION, quantiles: [0.95, 0.99] },
  ]);

  return {
    project: root.project,
    environments,
    telemetry: betterstack
      ? { hotDays: policy.logs.hotDays, coldMonths: policy.logs.coldMonths }
      : null,
    heartbeats: environments.flatMap((environment) =>
      jobs.map((job) => ({
        environment,
        service: job.service,
        kind: job.kind,
        name: job.name,
        periodSeconds: job.periodSeconds,
        graceSeconds: Math.ceil(job.periodSeconds / 5),
      })),
    ),
    workflowHeartbeats: policy.heartbeats.workflows.map((beat) => ({
      name: beat.name,
      workflow: beat.workflow,
      periodSeconds: beat.periodSeconds,
      graceSeconds: beat.graceSeconds,
      secret: beat.secret,
    })),
    sentry: projects.length === 0 ? null : { org: String(org), projects },
    slis,
    slos: {
      startAt: policy.slos.startAt,
      windowDays: policy.slos.windowDays,
      objectives,
      burnRateAlerts,
    },
    uptime: policy.uptime.map((target) => ({
      environment: target.environment,
      name: target.name,
      url: target.url,
      checkFrequencySeconds: target.checkFrequencySeconds,
      expectedStatusCodes: target.expectedStatusCodes ?? null,
      keyword: target.keyword ?? null,
      package: target.package ?? null,
    })),
    statusPage:
      page === undefined
        ? null
        : {
            subdomain: page.subdomain,
            companyName: page.companyName,
            companyUrl: page.companyUrl,
            timezone: page.timezone,
            customDomain: page.customDomain ?? null,
            published: page.published,
            environments: page.environments,
          },
    alerts: policy.alerts,
    notify: policy.notify,
  };
}
