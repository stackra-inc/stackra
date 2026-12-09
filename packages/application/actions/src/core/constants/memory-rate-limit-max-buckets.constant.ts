/**
 * Stackra file contract:
 * Purpose: `MEMORY_RATE_LIMIT_MAX_BUCKETS`, the most live buckets the memory rate-limit store keeps, the bound a flood of distinct keys cannot pass.
 * Boundary: a number only; read by `MemoryRateLimitStoreDriver`. Internal to this package.
 * Runtime: isomorphic
 * Governing contract: ADR 0217 (decision 2: token buckets); STA-3979 (F11 of the 2026-12-09 security audit).
 */

/** The most live buckets the memory store keeps; the least recently used one is dropped beyond it. */
export const MEMORY_RATE_LIMIT_MAX_BUCKETS = 50_000;
