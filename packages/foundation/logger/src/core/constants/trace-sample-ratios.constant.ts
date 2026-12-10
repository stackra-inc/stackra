/**
 * Stackra file contract:
 * Purpose: `TRACE_SAMPLE_RATIOS`, the shipped share of new traces the OTLP tracer samples in each environment
 *          (STA-3956): everything in `dev`, `test`, `preview` and `staging`, where traffic is small and every trace
 *          helps, and one in ten in `production`, where every request traced would cost more than it tells. A
 *          continued trace always follows its caller's sampled flag, so a sampled request stays whole across services.
 * Boundary: data only: the defaults of `OtlpConfig.traceSampleRatios`, which runway's `config.logger.otlp` layer
 *           overrides per environment (`traceSampleRatios.production: 0.25`), and which an explicit
 *           `traceSampleRatio` replaces in every environment. No code branches on an environment name.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1; amendment of 9 Dec 2026, STA-3956: per-environment defaults); ADR 0296
 *                     (decision 1: runway's values are the last layer).
 */

/** The share (0 to 1) of new traces sampled, by running environment. */
export const TRACE_SAMPLE_RATIOS = Object.freeze({
  dev: 1,
  test: 1,
  preview: 1,
  staging: 1,
  production: 0.1,
});
