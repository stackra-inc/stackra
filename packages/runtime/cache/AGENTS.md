# AGENTS — @stackra/cache

The cache port, its keys and its drivers. Member at `packages/runtime/cache` (`tier:lib`), in the programming model
v3.1 shape (ADR 0294, 0305). Entries `.`, `./contracts`, `./node` (the Valkey, Postgres and Encore drivers),
`./worker` (the Workers KV and Durable Object drivers and `CacheObject`, ADR 0542) and `./testing` (the shared
conformance suite). `./worker` reads bindings only through `workerBinding` (tests mock it) and needs no Workers type
package; `shardOf`, `shardName` and `entryRoute` are frozen once released, and the `CacheObject` wire protocol changes
additively only, because two versions run side by side during a gradual rollout.

## Where code goes

| You are writing…              | It goes in…                                 |
| ----------------------------- | ------------------------------------------- |
| A port                        | `src/contracts/ports/<name>.port.ts`        |
| A type a port needs           | `src/contracts/types/<name>.type.ts`        |
| A driver                      | `src/core/drivers/<name>.driver.ts`         |
| A server-only driver          | `src/node/drivers/<name>.driver.ts`         |
| A Workers-only driver         | `src/worker/drivers/<name>.driver.ts`       |
| A Durable Object class        | `src/worker/objects/<name>.object.ts`       |
| A conformance case            | `src/testing/constants/cache-conformance-cases.constant.ts` |
| A function, a constant, shape | `src/core/{functions,constants,schemas}/`   |
| The configuration             | `src/config/cache.config.ts`                |
| A test                        | `__tests__/<name>.<kind>.test.ts` beside it |

## Entries and barrels

- `src/{core,contracts,node,worker}/index.ts` are stand-in barrels until gen writes the entry barrels (STA-339); add
  every new public file to its barrel and to that entry's `index.test.ts`.
- `Cache` and `CacheNamespace` are exported from `./contracts` only, never from `.` (ADR 0294 decision 15). The
  `CacheKey` brand type sits in `src/contracts/types/` for the port's signature but is exported only from `.`, beside
  `CacheKey.of`. `./contracts` imports no other entry.

## This package

- Every driver is `storedCache` (`src/core/functions/`) over a `CacheEntryStore`: `memoryEntryStore`, or
  `textEntryStore` over an outside `CacheStore`. `storedCache` owns the namespace prefix, `coversKey`, tags, the stale
  window, the `CacheLock` fill, jitter, metrics and single-flight; a `put`, `forget` or `forgetTag` marks a covered
  load (or background reload) stale so it is not stored. Never repeat that in a driver.
- A store with an atomic set-if-absent gives `create` (memory: one synchronous check-and-set; Valkey: `SET … PX … NX`;
  Postgres: an upsert whose `where` replaces only a dead row, answered by `returning`); `storedCache.add` uses it with
  an exact lifetime. A store without one (the storage area, Workers KV) leaves it out and `add` rejects: never emulate
  it with a read then a write.
- A store that lists a prefix cheaply gives `keys`; one that cannot (Valkey) leaves it out and `storedCache` indexes
  each key under every covering key instead. Never `SCAN` or list a whole store. Set names start `k/` (covered keys)
  or `t/` (tags) and are kept apart from entry keys by `#` (Valkey) or marker keys under `#` (`markerSets`).
- A metric carries the key's owner only (`keyOwner`), never a key part, the namespace or a value, and a throwing
  metrics driver never changes an answer.
- `cache.lock` and `cache.metrics` select the `CacheLock` and `CacheMetrics` drivers; keep `CACHE_LOCK_DRIVERS`,
  `CACHE_METRICS_DRIVERS`, the schema enums and the `DriverRegistry` entries together. `locks` lives in
  @stackra/locking (`LocksCacheLockDriver`), which depends on this package; never the reverse.
- `./worker` code reads Worker bindings only through `workerBinding` (`src/worker/functions/`), which tests mock.
- The `encore` driver (STA-2935) imports no `encore.dev`: it runs on the keyspace calls the generated
  `stackra-encore/<member>/cache.ts` hands `provideEncoreCache`, and refuses to start without them. A set member is
  `<instant>:<key>`; an add drops dead members and writes the set's lifetime from its longest live member (Encore has
  no extend-only expiry). Keep `EncoreCacheOperations` in step with gen's `emitEncoreCache`. `provideEncoreCache` keeps
  one slot per member key (STA-2949): the driver runs on the member `cache.encore.member` names, or the only member
  that provided calls; several members in one process with none named is refused at construction, never shared.
- The `postgres` driver reaches Postgres only through the `CacheSql` port; this package never depends on
  @stackra/database (that package reaches this one through @stackra/actions, so the dependency would be a cycle).
  Raw SQL lives in `PostgresCacheDriver` only, each statement with a `// raw-sql:` reason, every value bound, the
  schema from the validated `postgres.schema`. The driver never creates a table: the default schema's tables are
  @stackra/database's migration `database.0005_create_cache_tables` (platform tables, no row-level security). A
  change to its tables changes `postgresCacheTables` and needs a new migration there.
- `CacheKey.subject(id)` is the only erasure tag (`~subject:<id>`); keep its `~` prefix, which no class name has, so
  it never covers a model key. Never import @stackra/privacy (it depends on this package).
- No tenant word here (final review R-59): scoping goes through `CacheNamespace`.
- `cache.namespace` selects the `CacheNamespace` driver (`shared`, or `scope` from @stackra/scope); keep
  `CACHE_NAMESPACE_DRIVERS`, the schema enum and the `DriverRegistry` entry together. A new `Cache` driver joins
  `DRIVERS` in `src/testing/functions/__tests__/run-cache-conformance.function.test.ts`, whose `cache.namespace` case
  is ADR 0150's enforcement (STA-1442); a skipped case names its reason in the driver's file contract.
- No parameter properties and no `#private` fields: apps typecheck this source under `erasableSyntaxOnly`.
- `CacheHealthIndicatorDriver` is the `HealthIndicator` driver: it reads one key that is never written, bounded by `health.timeout`; `health.critical: false` reports `degraded` instead of `down`. It reports the error's name, never its message.

## Rules that fail the build

- A package never imports an app, a service, `encore.dev`/`~encore/*`, or another package's `src/`.
- Versions are `catalog:<name>` or `workspace:*` only.
- Coverage meets the shared gate (lines/functions 80, branches 70).

## PII

| Data          | Where                                                                               | Handling                                                                      |
| ------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Cached values | process memory, the client `cache` area, Valkey, Postgres or Workers KV (by driver) | Whatever the caller stores, kept until expiry or eviction; never logged here. |
| Tags          | the same store as the values                                                        | Keys from `CacheKey.of`; no personal data unless a caller puts it in a key.   |
| Metrics       | `CacheMetrics` drivers (counters, debug lines)                                      | Key owner and numbers only.                                                   |
