/**
 * Stackra file contract:
 * Purpose: `MEMORY_RATE_LIMIT_SWEEP_EVERY`, the number of takes between two sweeps that drop the buckets that have refilled to capacity.
 * Boundary: a number only; read by `MemoryRateLimitStoreDriver`. Internal to this package.
 * Runtime: isomorphic
 * Governing contract: ADR 0217 (decision 2: token buckets); STA-3979 (F11 of the 2026-12-09 security audit).
 */

/** Takes between two sweeps of the expired buckets: the sweep is O(buckets), so it runs amortised, not per take. */
export const MEMORY_RATE_LIMIT_SWEEP_EVERY = 256;
