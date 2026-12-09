/**
 * Stackra file contract:
 * Purpose: `OtlpOptions`, the shape of `OtlpConfig`: where the OTLP/HTTP collector is, the service name every record
 *          carries, the name of the secret that holds the collector's headers, how records are batched, the share of
 *          new traces sampled and how often metrics are exported. One collector takes logs, traces and metrics.
 * Boundary: a shape class; it registers this package's own schema (`OTLP_CONFIG_SCHEMA`) for itself when the module
 *           loads. The collector's auth headers are a secret by name (`headersSecret`, the OpenTelemetry
 *           `OTEL_EXPORTER_OTLP_HEADERS` form `k=v,k2=v2`), read through the `SecretStore` port, never a value here. With
 *           no endpoint the reporter sends nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decisions 1 and 2: OTLP everywhere); ADR 0147 (decision 1: OTLP is the production
 *                     default); ADR 0173 (secrets by name); ADR 0294 (decisions 19 and 26).
 */
import { Int, Num, registerSchemas, Schema } from "@stackra/validation";

import { OTLP_CONFIG_SCHEMA } from "#core/constants/otlp-config-schema.constant";

/**
 * The OTLP log reporter's, tracer's and metrics driver's settings.
 *
 * @example
 * export class OtlpConfig extends BaseOtlpConfig {
 *   override endpoint = "https://otlp.example.test";
 *   override serviceName = "orders";
 * }
 */
export class OtlpOptions extends Schema {
  /** Records sent in one request; a full batch is sent at once. */
  @Int
  batchSize = 100;

  /** The longest a record waits before its batch is sent, in milliseconds. */
  @Int
  flushIntervalMs = 2000;

  /** Records held while the collector is slow; past it, the oldest are dropped. */
  @Int
  maxQueue = 2000;

  /** The share (0 to 1) of new traces sampled; a continued trace follows its caller's sampled flag. */
  @Num
  traceSampleRatio = 1;

  /**
   * How long one send waits for the collector, in milliseconds (100 to 60,000); a slower send is abandoned and its
   * batch dropped and counted, so a hung collector never holds a connection open. 10 seconds by default. This package
   * sits below `@stackra/transport` (which depends on `@stackra/errors`, and that on this package), so it bounds its
   * own request instead of calling `outboundFetch`.
   */
  @Int({
    min: 100,
    max: 60_000,
  })
  timeoutMs = 10_000;

  /** How often the metrics driver exports its cumulative values, in milliseconds. */
  @Int
  metricIntervalMs = 60_000;

  /**
   * The collector's base URL (`https://otlp.example.test`); logs, spans and metrics go to `<endpoint>/v1/logs`,
   * `/v1/traces` and `/v1/metrics`. Runway sets it; a malformed value fails boot. Empty falls back to
   * `fallbackEndpoint`.
   */
  endpoint = "";

  /**
   * The collector when runway sets no `endpoint`: `OtlpConfig` reads it from the standard
   * `OTEL_EXPORTER_OTLP_ENDPOINT` variable. Ambient, so unchecked here: a value that is not a URL is ignored with one
   * warning (`collectorEndpoint`), never a boot failure. Runway never sets it. Empty with no `endpoint` sends nothing.
   */
  fallbackEndpoint = "";

  /** The `service.name` resource attribute of every record, span and metric; empty leaves it out. */
  serviceName = "";

  /** The SCREAMING_SNAKE name of the secret holding the collector's headers (`k=v,k2=v2`); none when unset. */
  headersSecret = "OTEL_EXPORTER_OTLP_HEADERS";
}

registerSchemas([[OtlpOptions, OTLP_CONFIG_SCHEMA]]);
