/**
 * Stackra file contract:
 * Purpose: `ObservabilityPlan`, the telemetry of a repository as `observabilityPlan` builds it: the deployed
 *          environments, the OTLP destination with its log retention, the heartbeats (of jobs and of scheduled CI
 *          workflows), the Sentry projects, the service-level indicators, when objectives start, the objectives and
 *          their burn-rate alerts, the uptime monitors of public URLs, the status page, and
 *          the alerts and notification routes figentra/infra sets in a product's account.
 * Boundary: type only; pure data, so `stackra infra gen` can show it and `observabilityStack` can declare it.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decisions 1 to 6), ADR 0171 (decision 6: Sentry and Better Stack in the core stack),
 *                     ADR 0185 (decisions 1 and 3).
 */
import type { RunwayEnvironment } from "@stackra/runway";
import type { z } from "zod";

import type { OBSERVABILITY_SCHEMA } from "#core/constants/observability-schema.constant";
import type { HeartbeatKind } from "#core/enums/heartbeat-kind.enum";
import type { BurnRateAlert } from "#core/types/burn-rate-alert.type";
import type { ServiceSli } from "#core/types/service-sli.type";
import type { SloObjective } from "#core/types/slo-objective.type";

/** The telemetry plan. */
export type ObservabilityPlan = {
  /** The root runway's `project`: the Sentry team slug and the prefix of every resource name. */
  readonly project: string;
  /** The environments that get alerts and heartbeats: every root environment except dev and preview. */
  readonly environments: readonly RunwayEnvironment[];
  /** The Better Stack OpenTelemetry source and its retention; `null` without `providers.betterstack`. */
  readonly telemetry: {
    /** Days logs stay searchable. */
    readonly hotDays: number;
    /** Months the S3 archive keeps every log; 0 keeps no archive. */
    readonly coldMonths: number;
  } | null;
  /** One per deployed environment and job whose kind is switched on. */
  readonly heartbeats: readonly {
    readonly environment: RunwayEnvironment;
    readonly service: string;
    readonly kind: HeartbeatKind;
    readonly name: string;
    readonly periodSeconds: number;
    /** A fifth of the period, rounded up: Better Stack's recommended tolerance. */
    readonly graceSeconds: number;
  }[];
  /**
   * One per `observability.heartbeats.workflows` entry: a scheduled CI workflow beats it after it passes. Never on the
   * public status page; its ping URL is the CI secret `secret` names.
   */
  readonly workflowHeartbeats: readonly {
    /** Kebab-case, unique: names the heartbeat. */
    readonly name: string;
    /** The workflow file that beats it (`ci.yml`). */
    readonly workflow: string;
    readonly periodSeconds: number;
    readonly graceSeconds: number;
    /** The CI secret (listed in the root `secrets.ci`) that holds the ping URL. */
    readonly secret: string;
  }[];
  /** Crash reporting; `null` when no app member names a `telemetry.sentryProject`. */
  readonly sentry: {
    /** The organization slug, `providers.sentry.org`. */
    readonly org: string;
    /** One project per app member that names one. */
    readonly projects: readonly { readonly member: string; readonly slug: string }[];
  } | null;
  /** Availability and latency for every service member. */
  readonly slis: readonly ServiceSli[];
  /**
   * The service-level objectives (`observability.slos`): when they start, their window, the objectives the runway
   * declares (none before the first paying tenant) and the burn-rate alerts each gets.
   */
  readonly slos: {
    readonly startAt: "first-paying-tenant";
    /** Days the error budget covers. */
    readonly windowDays: number;
    /** One per declared indicator of a service: availability, latency or both. */
    readonly objectives: readonly SloObjective[];
    /** Four per objective: two that page (critical), two that open a ticket (warning). */
    readonly burnRateAlerts: readonly BurnRateAlert[];
  };
  /** One Better Stack uptime monitor per `observability.uptime` entry, probing a public URL from outside. */
  readonly uptime: readonly {
    readonly environment: RunwayEnvironment;
    /** Kebab-case, unique: names the monitor and its status page entry. */
    readonly name: string;
    readonly url: string;
    readonly checkFrequencySeconds: number;
    /** The codes that mean up, or `null` for any 2xx. */
    readonly expectedStatusCodes: readonly number[] | null;
    /** Text the body must contain, or `null` for none. */
    readonly keyword: string | null;
    /**
     * An npm package whose `latest` must install from the registry at `url` (dist-tag, version, tarball), or `null`
     * for a plain request of `url`.
     */
    readonly package: string | null;
  }[];
  /** The public status page, or `null` when the runway declares none (it starts at the first external customer). */
  readonly statusPage: {
    readonly subdomain: string;
    readonly companyName: string;
    readonly companyUrl: string;
    readonly timezone: string;
    readonly customDomain: string | null;
    readonly published: boolean;
    /** The monitored environments whose heartbeats and uptime monitors the page shows, one section each. */
    readonly environments: readonly RunwayEnvironment[];
  } | null;
  /** The alarms figentra/infra sets in the product's account, thresholds and environments resolved. */
  readonly alerts: z.output<typeof OBSERVABILITY_SCHEMA>["alerts"];
  /** The routes each severity reaches; critical pages on-call by default. */
  readonly notify: z.output<typeof OBSERVABILITY_SCHEMA>["notify"];
};
