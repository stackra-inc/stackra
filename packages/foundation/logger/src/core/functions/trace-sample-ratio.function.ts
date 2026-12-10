/**
 * Stackra file contract:
 * Purpose: `traceSampleRatio(config)`, the share of new traces the OTLP tracer samples (STA-3956): the explicit
 *          `traceSampleRatio` when runway sets one, else the running environment's share in `traceSampleRatios`
 *          (`TRACE_SAMPLE_RATIOS`: all before production, one in ten in production), else 1.
 * Boundary: pure; reads the three fields only. The shares are configuration, so no environment name is written here.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1; amendment of 9 Dec 2026, STA-3956: per-environment defaults).
 */
import type { OtlpConfig } from "#config/otlp.config";

/**
 * The share (0 to 1) of new traces to sample.
 *
 * @example
 * traceSampleRatio(config); // 0.1 in production with the shipped defaults
 */
export function traceSampleRatio(
  config: Pick<OtlpConfig, "traceSampleRatio" | "traceSampleRatios" | "runningEnvironment">,
): number {
  return config.traceSampleRatio ?? config.traceSampleRatios[config.runningEnvironment] ?? 1;
}
