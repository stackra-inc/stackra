/**
 * Stackra file contract:
 * Purpose: `EncoreEvictionPolicy`, the Redis eviction policies an Encore `CacheCluster` takes (`encore.dev`'s
 *          `EvictionPolicy`): what Redis does with keys when the cluster's memory is full.
 * Boundary: a type only; mirrors Encore 1.58.8's union so `@stackra/contracts` never imports `encore.dev` (ADR 0124).
 * Runtime: isomorphic
 * Governing contract: ADR 0124 (Encore is generated); STA-2935.
 */

/** A Redis eviction policy of an Encore cache cluster: `allkeys-lru` for a cache, `noeviction` for counters and locks. */
export type EncoreEvictionPolicy =
  | "noeviction"
  | "allkeys-lru"
  | "allkeys-lfu"
  | "allkeys-random"
  | "volatile-lru"
  | "volatile-lfu"
  | "volatile-ttl"
  | "volatile-random";
