/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./testing` entry of @stackra/cache: the shared `Cache` conformance suite (`runCacheConformance`)
 *          every driver of the port runs on the engine and Workers targets (ADR 0542 conformance plan), until
 *          `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Test code only; no production entry imports it.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0269; ADR 0542.
 */
export { runCacheConformance } from "#testing/functions/run-cache-conformance.function";
export type { CacheConformanceHarness } from "#testing/types/cache-conformance-harness.type";
export type { CacheConformanceResult } from "#testing/types/cache-conformance-result.type";
