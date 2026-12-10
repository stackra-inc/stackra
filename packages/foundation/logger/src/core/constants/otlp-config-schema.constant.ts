/**
 * Stackra file contract:
 * Purpose: `OTLP_CONFIG_SCHEMA`, the zod schema this package ships for `OtlpConfig` (exported as `OtlpConfig$`): the
 *          collector endpoint, the service name, the headers secret's name, the batching bounds, the trace sample ratio
 *          and the metric export interval; the export timeout, the per-environment trace sample shares and the running
 *          environment (STA-3956).
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults; the defaults equal `OtlpOptions`' initializers (tested). No secret value: only its name.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0173; ADR 0184 (amendment of 9 Dec
 *                     2026, STA-3956: per-environment defaults).
 */
import { RUNNING_ENVIRONMENT_SCHEMA } from "@stackra/config";
import { z } from "zod";

import { TRACE_SAMPLE_RATIOS } from "#core/constants/trace-sample-ratios.constant";

/** A sampling share, 0 to 1. */
const RATIO = z.number().min(0).max(1);

/** The shipped `OtlpConfig$`. */
export const OTLP_CONFIG_SCHEMA = z.object({
  endpoint: z.union([z.literal(""), z.url()]).default(""),
  // Ambient (`OTEL_EXPORTER_OTLP_ENDPOINT`): not checked here, so a malformed value never fails boot;
  // `collectorEndpoint` ignores one with a warning.
  fallbackEndpoint: z.string().default(""),
  serviceName: z.string().default(""),
  headersSecret: z
    .string()
    .regex(/^[A-Z][A-Z0-9_]*$/)
    .default("OTEL_EXPORTER_OTLP_HEADERS"),
  batchSize: z.number().int().min(1).max(10_000).default(100),
  flushIntervalMs: z.number().int().min(100).max(60_000).default(2000),
  maxQueue: z.number().int().min(1).default(2000),
  // Unset: the running environment's share in `traceSampleRatios` (STA-3956); set: that share everywhere.
  traceSampleRatio: RATIO.exactOptional(),
  metricIntervalMs: z.number().int().min(1000).max(3_600_000).default(60_000),
  // The longest one export request may take before it is abandoned (and tried once more), STA-3956.
  exportTimeoutMs: z.number().int().min(100).max(60_000).default(10_000),
  // The share of new traces sampled in each environment when `traceSampleRatio` is unset; a missing one samples all.
  traceSampleRatios: z
    .object({
      dev: RATIO.default(TRACE_SAMPLE_RATIOS.dev),
      test: RATIO.default(TRACE_SAMPLE_RATIOS.test),
      preview: RATIO.default(TRACE_SAMPLE_RATIOS.preview),
      staging: RATIO.default(TRACE_SAMPLE_RATIOS.staging),
      production: RATIO.default(TRACE_SAMPLE_RATIOS.production),
    })
    .default(() => ({ ...TRACE_SAMPLE_RATIOS })),
  // Runtime only, from STACKRA_ENVIRONMENT (the values layer refuses a runway or test value, STA-2844).
  runningEnvironment: RUNNING_ENVIRONMENT_SCHEMA,
});
