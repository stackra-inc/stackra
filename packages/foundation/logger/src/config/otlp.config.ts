/**
 * Stackra file contract:
 * Purpose: `OtlpConfig`, the configuration of the OTLP log reporter, tracer and metrics drivers (key `logger.otlp`):
 *          the collector, the service name, the headers secret's name, the batching bounds, the trace sample ratio and
 *          the metric export interval.
 * Boundary: a configuration class over `OtlpOptions`; runway's `config.logger.otlp` layer sets it per environment, and
 *           the headers secret comes from the secret store. Its env map reads one variable: the standard OpenTelemetry
 *           `OTEL_EXPORTER_OTLP_ENDPOINT` is the collector when runway sets no `endpoint`. A runway `endpoint` always
 *           wins, since the values layer applies after the environment (`buildConfig`), and with neither the drivers
 *           send nothing. No other OpenTelemetry variable is read: the headers stay a secret by name
 *           (`headersSecret`). A host overrides it as `class OtlpConfig extends BaseOtlpConfig` with `override`
 *           members only.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 20); ADR 0146 as amended; ADR 0184 (decision 2); the loop 1
 *                     amendment of 2026-12-04 (A8, question 3: the standard endpoint variable as the fallback).
 */
import { Config } from "@stackra/config";

import { OtlpOptions } from "#core/schemas/otlp-options.schema";

/**
 * The OTLP drivers' configuration. The collector is, in order: runway's `config.logger.otlp.endpoint` of the running
 * environment, else `OTEL_EXPORTER_OTLP_ENDPOINT`, else none (nothing is sent).
 *
 * @example
 * import { OtlpConfig as BaseOtlpConfig } from "@stackra/logger";
 *
 * export class OtlpConfig extends BaseOtlpConfig {
 *   override serviceName = "orders";
 * }
 */
export class OtlpConfig extends Config({
  schema: OtlpOptions,
  // The one OpenTelemetry variable read, and only as the fallback: a runway `endpoint` replaces it.
  env: { endpoint: "OTEL_EXPORTER_OTLP_ENDPOINT" },
}) {}
