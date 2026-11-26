/**
 * Stackra file contract:
 * Purpose: `OBSERVABILITY_SCHEMA`, the root runway's `observability` section, which `@stackra/runway` leaves open for
 *          its owner to check: log retention (`logs.hotDays` searchable, `logs.coldMonths` archived in `logs.coldStore`),
 *          the heartbeat switches (`heartbeats.crons`, `relays`, `workers`), the heartbeats scheduled CI workflows
 *          beat (`heartbeats.workflows`: name, workflow file, period, grace and the CI secret holding the ping URL),
 *          when objectives start (`slos.startAt`), the objectives themselves (`slos.objectives`: per service, an
 *          availability and a latency target over `slos.windowDays`, 30 by default; none before the first paying
 *          tenant)
 *          and the public status page (`statusPage`: its Better Stack subdomain, company, time zone, optional custom
 *          domain, whether it is published, and the environments whose heartbeats it shows). An omitted key takes the
 *          ADR 0184 value: 30 days hot, 13 months in S3, every heartbeat on, objectives from the first paying tenant,
 *          no status page. `uptime` lists the public URLs Better Stack probes from outside (a host's health path, the
 *          environment it belongs to, how often, and at most one of: the status codes that mean up when not 2xx, a
 *          keyword the body must contain, or an npm package whose `latest` must install from the registry at the
 *          URL); none by default.
 *          `alerts` holds the thresholds figentra/infra alarms on in a product's account (error rate, p95 latency,
 *          budget, database and cache saturation; on staging and production by default), `notify` the routes per
 *          severity (critical pages on-call by default), and `prodWatch` the production watch (STA-3695: a read-only
 *          Playwright config run on production every 15 minutes and after each deploy by default; none by default).
 * Boundary: internal; `observabilityPlan` reads it. Strict at every level, so a misspelt key fails.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decisions 3 to 5), ADR 0185 (decisions 1 and 3: on-call and the status page), ADR 0296 (decision 2:
 *                     root facts), ADR 0168 (decision 4: one schema-validated runway), ADR 0402; STA-3695.
 */
import { Enum } from "@stackra/contracts";
import { RunwayEnvironment } from "@stackra/runway";
import { z } from "zod";

/** A kebab-case name. */
const KEBAB = z.string().regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/, "Expected a kebab-case name");

/** How bad a firing alert is. */
const SEVERITY = z.enum(["critical", "warning", "info"]);

/** A runway environment name. */
const ENVIRONMENT = z.enum(
  Enum.values(RunwayEnvironment) as [RunwayEnvironment, ...RunwayEnvironment[]],
);

/** One metric alert with its defaults; its direction (above or below the threshold) is fixed per alert. */
function alert(threshold: number, window: string, severity: z.infer<typeof SEVERITY>) {
  return z
    .strictObject({
      enabled: z.boolean().default(true),
      threshold: z.number().min(0).default(threshold),
      window: z
        .string()
        .regex(/^[0-9]+m$/, "Expected minutes such as 5m")
        .default(window),
      severity: SEVERITY.default(severity),
    })
    .prefault({});
}

/** One notification route: Better Stack on-call, an email, a Slack channel id or a Linear team key. */
const ROUTE = z
  .string()
  .regex(
    /^(?:oncall|email:[^\s@]+@[^\s@]+\.[^\s@]+|slack:[A-Z0-9]{9,12}|linear:[A-Z][A-Z0-9]{1,9})$/,
    "Expected oncall, email:<address>, slack:<channel id> or linear:<team key>",
  );

/** The `observability` section of a root runway, defaults applied. */
export const OBSERVABILITY_SCHEMA = z.strictObject({
  logs: z
    .strictObject({
      hotDays: z.int().min(1).default(30),
      coldMonths: z.int().min(0).default(13),
      coldStore: z.enum(["s3"]).default("s3"),
    })
    .prefault({}),
  heartbeats: z
    .strictObject({
      crons: z.boolean().default(true),
      relays: z.boolean().default(true),
      workers: z.boolean().default(true),
      // Scheduled CI workflows that beat a heartbeat after they pass (a dead man's switch for CI itself). The ping
      // URL is a secret: `secret` names the CI secret that holds it, never the URL.
      workflows: z
        .array(
          z.strictObject({
            name: KEBAB,
            workflow: z
              .string()
              .regex(
                /^[a-z0-9][a-z0-9._-]*\.ya?ml$/,
                "Expected a workflow file name such as ci.yml",
              ),
            // Better Stack's shortest heartbeat period is 30 seconds.
            periodSeconds: z.int().min(30),
            graceSeconds: z.int().min(0),
            secret: z
              .string()
              .regex(/^[A-Z][A-Z0-9_]*$/, "Expected a secret name such as HEARTBEAT_URL_CI"),
          }),
        )
        .default([]),
    })
    .prefault({}),
  slos: z
    .strictObject({
      startAt: z.enum(["first-paying-tenant"]).default("first-paying-tenant"),
      // The objective window; the longest burn-rate window is three days.
      windowDays: z.int().min(7).max(90).default(30),
      // None until the first paying tenant (ADR 0184 decision 3): declaring one starts it.
      objectives: z
        .array(
          z
            .strictObject({
              service: z.string().min(1),
              // Percent of requests answered without a server error (below 500).
              availability: z.number().gt(0).lt(100).optional(),
              // Percent of requests at or under thresholdMs, a bucket bound of the duration histogram.
              latency: z
                .strictObject({
                  thresholdMs: z.int().positive(),
                  percent: z.number().gt(0).lt(100),
                })
                .optional(),
            })
            .refine(
              (objective) =>
                objective.availability !== undefined || objective.latency !== undefined,
              { message: "Declare availability, latency or both" },
            ),
        )
        .default([]),
    })
    .prefault({}),
  statusPage: z
    .strictObject({
      subdomain: z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/, "Expected a DNS label"),
      companyName: z.string().min(1),
      companyUrl: z.string().regex(/^https:\/\/\S+$/, "Expected an https:// URL"),
      timezone: z.string().min(1),
      customDomain: z
        .string()
        .regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/, "Expected a host name")
        .optional(),
      published: z.boolean(),
      environments: z
        .array(
          z.enum(Enum.values(RunwayEnvironment) as [RunwayEnvironment, ...RunwayEnvironment[]]),
        )
        .min(1),
    })
    .optional(),
  uptime: z
    .array(
      z.strictObject({
        name: KEBAB,
        url: z.string().regex(/^https:\/\/\S+$/, "Expected an https:// URL"),
        environment: z
          .enum(Enum.values(RunwayEnvironment) as [RunwayEnvironment, ...RunwayEnvironment[]])
          .default(RunwayEnvironment.Production),
        // Better Stack's shortest check interval is 30 seconds.
        checkFrequencySeconds: z.int().min(30).default(60),
        // A host whose healthy answer is not 2xx (a token-guarded route answers 401) names the codes that mean up.
        expectedStatusCodes: z.array(z.int().min(100).max(599)).min(1).optional(),
        // A body that must contain this text (a keyword monitor), for a route whose 2xx alone proves too little.
        keyword: z.string().min(1).optional(),
        // An npm package on the registry at `url`: the monitor resolves its `latest` dist-tag, reads that version and
        // downloads its tarball, the path `npm install` takes (a scripted Better Stack check).
        package: z
          .string()
          .regex(
            /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/,
            "Expected an npm package name",
          )
          .optional(),
      }),
    )
    .default([]),
  // Thresholds are settings (the design of 2026-11-06): a 5xx share in %, a p95 in ms, the rest in % of the resource.
  alerts: z
    .strictObject({
      environments: z.array(ENVIRONMENT).min(1).default(["staging", "production"]),
      errorRate: alert(2, "5m", "critical"),
      latencyP95: alert(1000, "10m", "warning"),
      dbCpu: alert(80, "15m", "warning"),
      dbConnections: alert(80, "10m", "warning"),
      dbFreeStorage: alert(20, "15m", "critical"),
      cacheMemory: alert(80, "15m", "warning"),
      cacheEvictions: alert(0, "15m", "warning"),
      budget: z
        .strictObject({
          enabled: z.boolean().default(true),
          forecastPercent: z.int().min(1).default(80),
          actualPercent: z.int().min(1).default(100),
        })
        .prefault({}),
    })
    .prefault({}),
  // The production watch (STA-3695). @stackra/runway's `prodWatchPlan` runs it with the same defaults
  // (`PROD_WATCH_DEFAULTS`); this copy keeps the section strict here, so a runway that declares a watch still parses.
  prodWatch: z
    .strictObject({
      config: z
        .string()
        .regex(
          /^(?!\/)(?!.*\.\.)\S+\.(?:ts|mts|js|mjs)$/,
          "Expected a repository-relative Playwright config such as apps/e2e/playwright.prod.config.ts",
        ),
      environments: z.array(ENVIRONMENT).min(1).default([RunwayEnvironment.Production]),
      everyMinutes: z.int().min(5).max(1440).default(15),
      afterDeploy: z.boolean().default(true),
    })
    .optional(),
  // No product goes silent: critical alerts page on-call unless the runway routes them elsewhere.
  notify: z
    .strictObject({
      critical: z.array(ROUTE).default(["oncall"]),
      warning: z.array(ROUTE).default([]),
      info: z.array(ROUTE).default([]),
    })
    .prefault({}),
});
