/**
 * Stackra file contract:
 * Purpose: `ENCORE_CACHE`, the process-wide slots the generated Encore cache files fill with their keyspace calls, one
 *          per member, which the `encore` `Cache` driver reads when it is built.
 * Boundary: module state, written only through `provideEncoreCache` and read only by `EncoreCacheDriver`; never
 *           exported from an entry. Empty until a generated `cache.ts` runs. One slot per member, so two members in one
 *           process (one Encore app over several members) never run on each other's keyspaces.
 * Runtime: node
 * Governing contract: ADR 0124 (Encore is generated); ADR 0150; STA-2935; STA-2949.
 */
import type { EncoreCacheOperations } from "#node/types/encore-cache-operations.type";

/** The provided keyspace calls by member key; empty before a generated cache file runs. */
export const ENCORE_CACHE: { readonly members: Map<string, EncoreCacheOperations> } = {
  members: new Map(),
};
