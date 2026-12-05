/**
 * Stackra file contract:
 * Purpose: `ENCORE_EVICTION_POLICIES`, every Redis eviction policy an Encore `CacheCluster` takes.
 * Boundary: constants only; read by `encoreResourcesOf`, which refuses an adopted cluster whose policy is not one of
 *           these (`runtime_name_invalid`), and which records the policy on the manifest's cluster row.
 * Runtime: isomorphic
 * Governing contract: ADR 0124 (Encore is generated); ADR 0150 (decision 1); STA-2935.
 */
import type { EncoreEvictionPolicy } from "@stackra/contracts";

/** Encore 1.58.8's `EvictionPolicy` values. */
export const ENCORE_EVICTION_POLICIES: readonly EncoreEvictionPolicy[] = [
  "noeviction",
  "allkeys-lru",
  "allkeys-lfu",
  "allkeys-random",
  "volatile-lru",
  "volatile-lfu",
  "volatile-ttl",
  "volatile-random",
];
