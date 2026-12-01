/**
 * Stackra file contract:
 * Purpose: `EncoreAppKeyspace`, a cache keyspace the app declares itself, outside Stackra (an `IntKeyspace` counter,
 *          idempotency keys, one-time codes), that a service keeps beside its generated cache in
 *          `defineService({ encore: { keyspaces: { "<subject>": { name, cluster, declared: "elsewhere" } } } })`: its key
 *          pattern and the cluster it lives on, so gen records and locks them and never declares, renames or refuses
 *          them.
 * Boundary: a type only; static data. Gen writes no Encore code for it: the app's own `new IntKeyspace(...)` (or any
 *           keyspace type) stays where it is, on its own cluster (`academorix` evicting, `academorix-strict`
 *           `noeviction`, ...). Its subject is any key but the generated `cache.entries` and `cache.sets`.
 * Runtime: isomorphic
 * Governing contract: ADR 0124 (Encore is generated); ADR 0294 (decisions 20 and 22); STA-2935; STA-2949.
 */

/** A keyspace the app declares elsewhere, kept beside the generated cache. */
export type EncoreAppKeyspace = {
  /** The keyspace's key pattern as the app declares it (`"identity/signup/:bucket/:key/:window"`). */
  readonly name: string;
  /** The `CacheCluster` it lives on (`"academorix-strict"` for a `noeviction` cluster). */
  readonly cluster: string;
  /** The app declares the keyspace itself; gen only records and locks its name. */
  readonly declared: "elsewhere";
};
