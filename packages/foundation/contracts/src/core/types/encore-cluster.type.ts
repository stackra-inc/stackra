/**
 * Stackra file contract:
 * Purpose: `EncoreCluster`, the cache cluster a service adopts from an existing Encore app in `defineService({ encore:
 *          { cluster } })`: its name and either the eviction policy it already runs with (the service declares it,
 *          with that policy) or `declared: "elsewhere"` (one cluster of the app, declared once by another service or
 *          the app's own code, which the service only references with Encore's `CacheCluster.named`).
 * Boundary: a type only; static data. A policy is never assumed for an adopted cluster: re-declaring an existing
 *           `noeviction` cluster as `allkeys-lru` would let Redis evict keys that must stay, so gen refuses an adopted
 *           cluster that states neither (`encore_name_invalid`).
 * Runtime: isomorphic
 * Governing contract: ADR 0124 (Encore is generated); ADR 0294 (decisions 20 and 22); STA-2935.
 */
import type { EncoreEvictionPolicy } from "#core/types/encore-eviction-policy.type";

/** An adopted Encore cache cluster: declared by this service with its existing policy, or referenced from elsewhere. */
export type EncoreCluster =
  | {
      /** The existing `CacheCluster` name. */
      readonly name: string;
      /** The policy the existing cluster runs with; the service declares the cluster with it. */
      readonly evictionPolicy: EncoreEvictionPolicy;
    }
  | {
      /** The existing `CacheCluster` name. */
      readonly name: string;
      /**
       * The cluster is declared once elsewhere in the app (another service, or the app's own code); this service
       * references it with `CacheCluster.named(name)` and never re-declares it or its policy.
       */
      readonly declared: "elsewhere";
    };
