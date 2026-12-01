/**
 * Stackra file contract:
 * Purpose: `ENCORE_CACHE`, the process-wide slot the generated Encore cache file fills with its keyspace calls, which
 *          the `encore` `Cache` driver reads when it is built.
 * Boundary: module state, written only through `provideEncoreCache` and read only by `EncoreCacheDriver`; never
 *           exported from an entry. Empty until the generated `cache.ts` runs.
 * Runtime: node
 * Governing contract: ADR 0124 (Encore is generated); ADR 0150; STA-2935.
 */
import type { EncoreCacheOperations } from "#node/types/encore-cache-operations.type";

/** The provided keyspace calls, or `undefined` before the generated cache file runs. */
export const ENCORE_CACHE: { operations?: EncoreCacheOperations } = {};
