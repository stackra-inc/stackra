/**
 * Stackra file contract:
 * Purpose: the Sentry driver of the `ErrorReporter` port (driver name `sentry`): each reported error becomes one
 *          Sentry envelope POSTed to the project of the DSN secret, sampled by `SentryConfig.sampleRate`, tagged with
 *          the correlation id its call answered with (`correlation_id`) and the tenant (`scope_id`), and carrying
 *          the trace and span it happened in (`contexts.trace`): each from the caller's context, else from the
 *          `TelemetryContext` of the work that reported.
 * Boundary: no vendor SDK (ADR 0147 decision 1): web-standard `fetch` and `crypto` only, so it runs in a service, a
 *           Worker and a browser. The DSN is read once through the `SecretStore` port by the name `dsnSecret`; with
 *           no value, or a malformed one, nothing is sent. `report` never throws and never awaits: a failed or refused
 *           send is dropped, so reporting cannot add a second failure, and counted in `dropped` (the first loss also
 *           writes one `errors.sentry_report_dropped` line with its reason, never the error). `flush()` waits for the sends in flight (call it before
 *           a process exits).
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 6: Sentry handles crash reports, no personal data); ADR 0147 (decision 1: no
 *                     vendor SDK in packages; amendment of 2026-12-09: one correlation id); ADR 0173 (secrets by
 *                     name); ADR 0294 (decision 16); ADR 0232 (amendment of 2026-12-09: a dropped report is counted).
 */
import type { SecretStore } from "@stackra/config/contracts";
import { Driver } from "@stackra/container";
import { currentTelemetryContext } from "@stackra/contracts";
import type { Clock } from "@stackra/contracts";

import type { SentryConfig } from "#config/sentry.config";
import { ErrorReporter } from "#contracts/ports/error-reporter.port";
import type { ErrorReportContext } from "#contracts/types/error-report-context.type";
import { sentryEnvelope } from "#core/functions/sentry-envelope.function";
import { sentryTarget } from "#core/functions/sentry-target.function";
import type { SentryTarget } from "#core/types/sentry-target.type";

/** The client name Sentry records for this reporter. */
const CLIENT = "stackra-errors/1.0";

/**
 * Reports errors to Sentry.
 *
 * @example
 * // runway.yaml (production): config.errors.sentry: { environment: production, sampleRate: 1 }
 * reporter.report(error);
 * await reporter.flush();
 */
export class SentryErrorReporterDriver extends Driver(ErrorReporter) {
  private readonly config: SentryConfig;

  private readonly secrets: SecretStore;

  private readonly clock: Clock;

  /** The parsed DSN; `null` once read and found missing or malformed. */
  private target: SentryTarget | null | undefined;

  private readonly inFlight = new Set<Promise<void>>();

  /** The reports lost so far; read through `dropped`. */
  private lost = 0;

  /**
   * @param config - the DSN secret's name, the tags and the sampling rate.
   * @param secrets - the store the DSN is read from.
   * @param clock - the time each report carries.
   */
  constructor(config: SentryConfig, secrets: SecretStore, clock: Clock) {
    super();
    this.config = config;
    this.secrets = secrets;
    this.clock = clock;
  }

  /**
   * How many reports this driver lost: a send that failed or was refused, or an envelope that could not be built. A
   * sampled-out report is not a loss and is not counted.
   */
  get dropped(): number {
    return this.lost;
  }

  /** Sends `error` to Sentry when the DSN is set and the sample keeps it, tagged with `context`'s correlation id. */
  report(error: unknown, context?: ErrorReportContext): void {
    try {
      const target = this.resolve();
      if (target === null || Math.random() >= this.config.sampleRate) return;
      const eventId = globalThis.crypto.randomUUID().replaceAll("-", "");
      // the caller's ids first, then the ids of the work that reported (ADR 0147 amendment of 2026-12-09)
      const ambient = currentTelemetryContext();
      const ids = {
        correlationId: context?.correlationId ?? ambient.correlationId,
        traceId: context?.traceId ?? ambient.traceId,
        spanId: context?.spanId ?? ambient.spanId,
        scopeId: context?.scopeId ?? ambient.scopeId,
      };
      const body = sentryEnvelope(error, {
        eventId,
        at: this.clock.now(),
        dsn: target.dsn,
        environment: this.config.environment,
        release: this.config.release,
        ...(ids.correlationId === undefined ? {} : { correlationId: ids.correlationId }),
        ...(ids.traceId === undefined ? {} : { traceId: ids.traceId }),
        ...(ids.spanId === undefined ? {} : { spanId: ids.spanId }),
        ...(ids.scopeId === undefined ? {} : { scopeId: ids.scopeId }),
      });
      const sent = globalThis
        .fetch(target.endpoint, {
          method: "POST",
          headers: {
            "content-type": "application/x-sentry-envelope",
            "x-sentry-auth": `Sentry sentry_version=7, sentry_key=${target.key}, sentry_client=${CLIENT}`,
          },
          body,
        })
        .then(
          (response) => {
            // Sentry answers 429 when rate-limited and 4xx for a bad envelope: the report is lost all the same.
            if (!response.ok) this.drop(`status ${response.status}`);
          },
          () => this.drop("network"),
        );
      this.inFlight.add(sent);
      void sent.finally(() => this.inFlight.delete(sent));
    } catch {
      // Reporting never fails its caller; a report that could not be built is still counted.
      this.drop("build");
    }
  }

  /** Resolves once every send started so far has finished or failed. */
  async flush(): Promise<void> {
    await Promise.all(this.inFlight);
  }

  /** The target, read from the secret on first use. */
  private resolve(): SentryTarget | null {
    if (this.target === undefined) {
      const dsn = this.secrets.get(this.config.dsnSecret);
      this.target = (dsn === undefined ? undefined : sentryTarget(dsn)) ?? null;
    }
    return this.target;
  }

  /**
   * Counts one lost report; the first loss writes one structured line (never the error, which may be what leaked)
   * so an operator learns reports are being lost before they look for one that never came.
   */
  private drop(reason: string): void {
    this.lost += 1;
    if (this.lost !== 1) return;
    try {
      // oxlint-disable-next-line no-console -- reason: the reporter's own failure has no reporter left to go to
      console.warn(
        JSON.stringify({ level: "warn", event: "errors.sentry_report_dropped", reason }),
      );
    } catch {
      // nowhere left to write
    }
  }
}
