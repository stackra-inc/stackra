/**
 * Stackra file contract:
 * Purpose: `SentryOptions`, the shape of `SentryConfig`: the name of the secret that holds the DSN, the environment and
 *          release every report is tagged with, the share of errors reported, and how long one send waits for Sentry
 *          (`timeoutMs`).
 * Boundary: a shape class; it registers this package's own schema (`SENTRY_CONFIG_SCHEMA`) for itself when the module
 *           loads. The DSN is a secret by name (`dsnSecret`), read through the `SecretStore` port by the driver, never
 *           a value here. The defaults report nothing until the secret is set. The one Sentry source (ADR 0465,
 *           stackra-226): logger's `TelemetryConfig` holds no DSN and no error sampling and defers to this class, for
 *           server and client reporters alike.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 6: Sentry handles crash reports); ADR 0173 (secrets by name); ADR 0294
 *                     (decisions 19 and 26); ADR 0465 (one Sentry config); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Int, Num, registerSchemas, Schema } from "@stackra/validation";

import { SENTRY_CONFIG_SCHEMA } from "#core/constants/sentry-config-schema.constant";

/**
 * The Sentry reporter's settings.
 *
 * @example
 * export class SentryConfig extends BaseSentryConfig {
 *   override environment = "production";
 *   override sampleRate = 0.5;
 * }
 */
export class SentryOptions extends Schema {
  /** The share of errors reported, 0 to 1. */
  @Num({
    min: 0,
    max: 1,
  })
  sampleRate = 1;

  /**
   * How long one send waits for Sentry, in milliseconds (100 to 60,000); a slower send is abandoned and the report
   * dropped, so a hung ingest endpoint never holds a connection open. 10 seconds by default. This package cannot use
   * `outboundFetch`: `@stackra/transport` depends on this package, so the driver bounds its own request.
   */
  @Int({
    min: 100,
    max: 60_000,
  })
  timeoutMs = 10_000;

  /** The SCREAMING_SNAKE name of the secret holding the DSN; reporting is off while the store has no value for it. */
  dsnSecret = "SENTRY_DSN";

  /** The environment each report is tagged with (`production`); none when empty. */
  environment = "";

  /** The release each report is tagged with (a version or a commit); none when empty. */
  release = "";
}

registerSchemas([[SentryOptions, SENTRY_CONFIG_SCHEMA]]);
