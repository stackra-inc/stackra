/**
 * Stackra file contract:
 * Purpose: `OtlpConfig`, the configuration of the OTLP log reporter, tracer and metrics drivers (key `logger.otlp`):
 *          the collector, the service name, the headers secret's name, the batching bounds, the trace sample ratio and
 *          the metric export interval.
 * Boundary: a configuration class over `OtlpOptions`; runway's `config.logger.otlp` layer sets it per environment, and
 *           the headers secret comes from the secret store. Its env map reads one variable, the standard OpenTelemetry
 *           `OTEL_EXPORTER_OTLP_ENDPOINT`, into `fallbackEndpoint`: the collector when runway sets no `endpoint`
 *           (`collectorEndpoint`). A runway `endpoint` always wins, and with neither the drivers send nothing. The
 *           variable is ambient: a value that is not a URL is ignored with one warning naming it, never a boot
 *           failure, while a malformed runway `endpoint` still fails. It is not a secret: gen lists it as a `public`
 *           manifest row, so runway's secret sync never asks for it. No other OpenTelemetry variable is read: the
 *           headers stay a secret by name (`headersSecret`). `STACKRA_ENVIRONMENT` is read into `runningEnvironment`
 *           (runtime only, STA-2844), which picks the share of new traces sampled (`traceSampleRatios`, STA-3956). A host overrides it as
 *           `class OtlpConfig extends BaseOtlpConfig` with `override` members only.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 20); ADR 0146 as amended; ADR 0184 (decision 2); the loop 1
 *                     amendment of 2026-12-04 (A8, question 3: the standard endpoint variable as the fallback).
 */
import { Config } from "@stackra/config";

import { OtlpOptions } from "#core/schemas/otlp-options.schema";

/**
 * The OTLP drivers' configuration. The collector is, in order: runway's `config.logger.otlp.endpoint` of the running
 * environment, else `OTEL_EXPORTER_OTLP_ENDPOINT` when it is a URL, else none (nothing is sent).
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
  // The one OpenTelemetry variable read, into its own unchecked field: a runway `endpoint` wins over it, and a
  // malformed value is ignored with a warning instead of failing boot (`collectorEndpoint`).
  // `runningEnvironment` is runtime only (STA-2844): it picks the environment's trace sample share (STA-3956).
  env: {
    fallbackEndpoint: "OTEL_EXPORTER_OTLP_ENDPOINT",
    runningEnvironment: "STACKRA_ENVIRONMENT",
  },
}) {}
