# @stackra/cache

## 0.39.0

### Patch Changes

- @stackra/storage@0.39.0
  - @stackra/console@0.39.0
  - @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/validation@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0
  - @stackra/storage@0.38.0
  - @stackra/console@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/validation@0.38.0

## 0.37.1

### Patch Changes

- @stackra/storage@0.37.1
  - @stackra/console@0.37.1
  - @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/validation@0.37.1

## 0.37.0

### Minor Changes

- 1ff0cb6: A deployed environment now refuses every dev-only config default that keeps state in one process (ADR 0541, amendment
  of 2026-12-09; STA-3944). Each config below gains an `environment` field read from `STACKRA_ENVIRONMENT` only, and
  `refuseDevOnly` fails boot in `preview`, `staging` and `production` with `ConfigInvalidError` naming the field, what
  the value loses and the runway key to set; `dev` and `test` keep every default.
  
  - `tenancy.tenant_keys`: `driver` `ephemeral` or `memory` (set `secret` or `kms`) and `store` `memory` (set
    `postgres`). Data sealed under a per-process key was unreadable after a restart (ADR 0541 decision 7.2).
  - `tenancy.custom_hostnames.driver` `memory` (set `cloudflare`).
  - `app.edge.nonces` `memory` (set `cache`, over a shared cache).
  - `cache.driver` `memory` (set `valkey`, `postgres`, `durable_object` or `encore`).
  - `queue.broker.driver` `memory` (set `valkey`, `topic` or `cloudflare_queues`).
  - `realtime.driver` `memory` (set `sse`, `websocket` or `durable_object`).
  - `filesystem.disk` `memory` (set `s3`, `gcs`, `r2`, `local` or `encore_bucket`).
  - `media.uploader` `memory` (set `http` or `tus`).
  - `notifications.driver` `memory` (set `notifications`).
  - `identity.approvalChallenges` `memory` (set the records driver your product registers).
  
  `@stackra/runway`'s `WORKERS_PACKAGE_PRESETS` gains `@stackra/realtime` (`realtime.driver: durable_object`), so
  `stackra create --target workers` writes it for a service that installs the package. `@stackra/repo-checks`'
  `DEV_ONLY_DEFAULTS_BASELINE` shrinks to `SignerConfig.driver`. The 0.37 upgrade note lists each value to set.
  
  `@stackra/gen` writes a host override of a package configuration as `Base<X>$.safeExtend({...})` instead of
  `.extend({...})`: zod refuses to overwrite a key of a refined object with `extend`, and a package schema now refines
  its object to refuse dev-only values; `safeExtend` keeps the refusal.

### Patch Changes

- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [ef71f40]
- Updated dependencies [999fbe2]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [e8c0bf2]
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/container@0.37.0
  - @stackra/console@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/storage@0.37.0

## 0.36.1

### Patch Changes

- @stackra/storage@0.36.1
  - @stackra/console@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/validation@0.36.1

## 0.36.0

### Patch Changes

- Updated dependencies [b9a59f8]
  - @stackra/config@0.36.0
  - @stackra/storage@0.36.0
  - @stackra/console@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Minor Changes

- 8e0fd54: Fill the Durable Object lock and cache drivers of the Cloudflare Workers target (ADR 0542, STA-3397).
  
  - `@stackra/locking/worker`: `DurableObjectLockDriver` (`locking.driver: durable_object`) holds each key in the
    `LockObject` shard its key hashes to. A lease across shards is taken all or none, with a fencing token from a
    shard-wide counter that only grows; renewal and release match the owner and the token, and a lease lapses after its
    ttl on the object's clock, with lapsed holds swept by the object's alarm.
  - `PostgresLockDriver` is marked worker-safe (`runtimes: ["node", "worker"]`): it holds no session state.
  - `@stackra/locking/testing`: `runLockConformance` runs the port's rules (`lock.exclusive`, `lock.all-or-none`,
    `lock.fencing`, `lock.renew`, `lock.release-own`, `lock.ttl`) on any driver; the memory, Durable Object, Valkey and
    Postgres drivers pass it. The package gains an integration tier (`test:int`).
  - `@stackra/cache/worker`: `DurableObjectCacheDriver` (`cache.driver: durable_object`) is a stored cache over
    `CacheObject` shards, consistent across isolates, with an atomic `add`. Keys route by namespace and their first two
    segments, so `forget` of a record asks one object.
  - `WorkersCacheDriver` (KV) now checks that its binding is a whole KV namespace and refuses a key past KV's 512 bytes
    with a clear `RangeError` before KV is called.
  - `@stackra/cache/testing`: `runCacheConformance(make, options)` hands `make` a `CacheConformanceHarness` (a namespace
    and a clock the suite moves) and runs `cache.put-get`, `cache.forget`, `cache.tags`, `cache.remember`, `cache.add` and
    `cache.namespace`; every shipped driver passes it, the per-driver namespace test now being its `cache.namespace` case.
- 8e0fd54: Declare the Cloudflare Workers service target of ADR 0542 (STA-3397). Each package that owns a port gains a `./worker`
  entry with its Workers driver: `cloudflare_queues` for the broker publisher and the queue (`@stackra/queue/worker`, with
  `consumeJobBatch`), `hyperdrive` for the database (`@stackra/database/worker`, with `hyperdriveInvocation`),
  `durable_object` for locks, cache and realtime (with the `LockObject`, `CacheObject` and `RealtimeRoomObject` classes),
  `r2` for the filesystem, the event consumer and one-pass relay (`@stackra/outbox/worker`) and the Cron Trigger dispatch
  (`@stackra/scheduler/worker`). `@stackra/app/worker` adds `createWorkerService` with its router, call answer and env
  resolution; gen adds the Workers emitters and `MemberIR.workers`; Runway adds the Workers build facts and service
  settings schemas, `renderWorkerBindings` and `workerServiceSteps`; `Driver(Port, { runtimes })` lets a `./node` driver
  declare it also runs on Workers. New config keys carry defaults (`queue.broker.cloudflareQueues`,
  `database.hyperdrive`, `locking.durableObject`, `cache.durableObject`, `realtime.durableObject`, `filesystem.r2`,
  `scheduler.workers`), and the shared conformance suites (`runBrokerPublisherConformance`, `runScheduleConformance`,
  `runLockConformance`, `runCacheConformance`, `runRealtimeDriverConformance`, `runDatabaseConformance`,
  `runFileSystemConformance`) are declared in each `./testing` entry. The new functions and drivers are contract
  declarations that throw until their lanes fill them; nothing selects them by default, so the engine target behaves as
  before.

### Patch Changes

- 18a1acf: The Valkey drivers (idempotency and rate-limit stores, cache, lock, queue broker publisher, realtime fan-out) and the Postgres lock and cache drivers now have integration tests that run against a real Valkey and a real Postgres (Testcontainers), including several instances racing on one lock, bucket, key or tag. A new queue test runs several workers on `queue.reserve_job` at once and shows that every due job is reserved exactly once, that a worker skips a job another worker holds instead of waiting for it, and that a lapsed lease goes to one worker only. `@stackra/actions`, `@stackra/cache`, `@stackra/locking` and `@stackra/realtime` gain a `test:int` script. No runtime code changes.
- Updated dependencies [16e6993]
- Updated dependencies [030d798]
- Updated dependencies [a1f251b]
- Updated dependencies [9648943]
- Updated dependencies [c2c1b23]
- Updated dependencies [31613c2]
- Updated dependencies [06dfe27]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/console@0.35.0
  - @stackra/config@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/container@0.35.0
  - @stackra/storage@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

- 5c17430: A signed edge request can no longer be replayed against another API instance of the same region. `Cache.add(key,
  value, ttl)` is an atomic set-if-absent that answers whether it stored: one `SET … PX … NX` on Valkey, an upsert that
  replaces only a dead row on Postgres, one check-and-set in memory; the `storage` and `workers` drivers have none and
  reject it, as does the port's default for any other driver. `EdgeNonceStore` gains the `cache` driver, which claims
  each request id with `Cache.add`, so every instance sharing a `valkey` or `postgres` cache refuses a replay; a region
  with more than one API instance sets `app.edge.nonces: cache`. `EdgeSigningKeys` gains the `secrets` driver, which
  reads the signing keys from the bound `SecretStore` on every check (the secret `app.edge.signingKeysSecret` names,
  `STACKRA_EDGE_SIGNING_KEYS` by default). `bootApp` still binds the environment the app started with as that store and
  does not reload it, so a key rotation still needs a restart with either `env` or `secrets`; a reloading store is
  STA-2804. `memory` stays the default for both ports (ADR 0437, STA-2803).
- cf7a1e7: A converted Encore service keeps the app's own cache keyspaces beside the generated cache (STA-2949): a keyspace the
  app declares itself (an `IntKeyspace` counter, idempotency keys, one-time codes) is listed in
  `defineService({ encore: { keyspaces: { "<subject>": { name, cluster, declared: "elsewhere" } } } })` (new
  `EncoreAppKeyspace` type), each on the cluster it names, evicting or `noeviction`. Gen never declares, renames or
  refuses it as unknown; it is a manifest row with `declared: "elsewhere"` and its `cluster`, its key pattern locked like
  any name and its cluster free to move. One on a generated subject, not declared elsewhere, or with a name Encore refuses
  is `runtime_name_invalid`; two keyspaces with one key pattern on one cluster are `runtime_name_collision`.
  `provideEncoreCache(member, operations)` now takes the member key and keeps one slot per member, so two members in one
  process never share keyspace calls; the `encore` driver runs on the member the new `cache.encore.member` option names,
  or on the only member that provided calls. Regenerate `stackra-encore/<member>/cache.ts` with `stackra gen`.
- 669ea0d: A service's generated Encore app now declares the cache, secrets and buckets its runtime drivers use (STA-2935):
  `stackra-encore/<member>/cache.ts` (a `CacheCluster` and its entries and sets keyspaces) when runway selects
  `config.cache.driver: encore`, `secrets.ts` (one `secret()` per `@Secret` name) when runway selects
  `config.secrets.store: encore`, and `buckets.ts` (one `Bucket` per `.bucket.ts` class). Their names are recorded and
  locked in the manifest's `encore` section, and an existing app's names can be adopted with
  `defineService({ encore: { cluster, keyspaces, buckets, secrets } })`. New runtime drivers run on them without importing
  `encore.dev`: `encore` for `Cache` (`@stackra/cache/node`), `encore` for `SecretStore` (`@stackra/config`) and
  `provided` for `EncoreBucket` (`@stackra/filesystem/node`, picked by `filesystem.encore.bucket`). A cache tag or cover set is never cut short of its longest live entry by a concurrent add, so `forgetTag` and
  `forget` always find it. An adopted cache cluster states its eviction policy
  (`cluster: { name, evictionPolicy }`, new `EncoreCluster` and `EncoreEvictionPolicy` types), which gen declares and locks
  beside the name, or is shared by several services of one app with `cluster: { name, declared: "elsewhere" }`, referenced
  through `CacheCluster.named`; a bare cluster name is refused.

### Patch Changes

- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- c08a069: The `postgres` cache driver quotes the configured `postgres.schema` with `quoteIdentifier` in every statement, so a
  schema name that is not a snake_case Postgres identifier is refused at the statement instead of reaching the SQL text;
  the tag upsert names the existing row through the alias `kept`. The mail renderer's `richText` hands
  `sanitizeHtml(html, policy === undefined ? undefined : narrowHtmlPolicy(policy))` straight to the sink; the HTML it
  keeps is unchanged. Both changes clear the Semgrep findings that failed the SAST job on main.
- Updated dependencies [422f765]
- Updated dependencies [5ef9f71]
- Updated dependencies [5ef9f71]
- Updated dependencies [6c6f275]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [8a465a8]
- Updated dependencies [e4c3068]
- Updated dependencies [5d0e7b5]
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
- Updated dependencies [601c9a3]
  - @stackra/config@0.34.0
  - @stackra/console@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/container@0.34.0
  - @stackra/storage@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
- Updated dependencies [e885a38]
  - @stackra/contracts@0.33.1
  - @stackra/storage@0.33.1
  - @stackra/console@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/validation@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/storage@0.33.0
  - @stackra/console@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
  - @stackra/config@0.32.0
  - @stackra/storage@0.32.0
  - @stackra/console@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- @stackra/storage@0.31.0
  - @stackra/console@0.31.0
  - @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [8c17109]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
  - @stackra/contracts@0.30.0
  - @stackra/container@0.30.0
  - @stackra/storage@0.30.0
  - @stackra/console@0.30.0
  - @stackra/config@0.30.0
  - @stackra/validation@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
  - @stackra/container@0.29.0
  - @stackra/storage@0.29.0
  - @stackra/console@0.29.0
  - @stackra/config@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/storage@0.28.0
  - @stackra/console@0.28.0
  - @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- @stackra/storage@0.27.0
  - @stackra/console@0.27.0
  - @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- @stackra/storage@0.26.0
  - @stackra/console@0.26.0
  - @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/storage@0.25.0
  - @stackra/console@0.25.0
  - @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- @stackra/storage@0.24.0
  - @stackra/console@0.24.0
  - @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- @stackra/storage@0.23.0
  - @stackra/console@0.23.0
  - @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- @stackra/storage@0.22.0
  - @stackra/console@0.22.0
  - @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/storage@0.21.0
  - @stackra/console@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/storage@0.20.0
  - @stackra/console@0.20.0
  - @stackra/config@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- b59aa22: The `postgres` cache driver's tables now ship as a migration: `database.0005_create_cache_tables` makes
  `cache.entries` and `cache.set_members` (unlogged, "C"-collated keys, sweep indexes) with `if not exists`, so it adopts
  tables a service made earlier from `postgresCacheTables("cache")` and keeps their rows. They are platform tables, with
  no `tenant_id` and no row-level security: each key already carries its `CacheNamespace` prefix and the driver runs
  outside the caller's transaction. The driver never creates a table; a missing one rejects the call.
- Updated dependencies [58e3066]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0
  - @stackra/config@0.19.0
  - @stackra/storage@0.19.0
  - @stackra/console@0.19.0
  - @stackra/container@0.19.0
  - @stackra/validation@0.19.0

## 0.18.1

### Patch Changes

- @stackra/storage@0.18.1
  - @stackra/console@0.18.1
  - @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- @stackra/storage@0.18.0
  - @stackra/console@0.18.0
  - @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- @stackra/storage@0.17.2
  - @stackra/console@0.17.2
  - @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/storage@0.17.1
  - @stackra/console@0.17.1
  - @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Patch Changes

- @stackra/storage@0.17.0
  - @stackra/console@0.17.0
  - @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/validation@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/storage@0.16.0
  - @stackra/console@0.16.0
  - @stackra/config@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/storage@0.15.0
  - @stackra/console@0.15.0
  - @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- @stackra/storage@0.14.4
  - @stackra/console@0.14.4
  - @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- @stackra/storage@0.14.3
  - @stackra/console@0.14.3
  - @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/validation@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/storage@0.14.2
  - @stackra/console@0.14.2
  - @stackra/config@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/storage@0.14.1
  - @stackra/console@0.14.1
  - @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/validation@0.14.1

## 0.14.0

### Patch Changes

- @stackra/storage@0.14.0
  - @stackra/console@0.14.0
  - @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/validation@0.14.0

## 0.13.0

### Patch Changes

- @stackra/storage@0.13.0
  - @stackra/console@0.13.0
  - @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/validation@0.13.0

## 0.12.0

### Patch Changes

- @stackra/storage@0.12.0
  - @stackra/console@0.12.0
  - @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/validation@0.12.0

## 0.11.1

### Patch Changes

- @stackra/storage@0.11.1
  - @stackra/console@0.11.1
  - @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/validation@0.11.1

## 0.11.0

### Patch Changes

- @stackra/storage@0.11.0
  - @stackra/console@0.11.0
  - @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/validation@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/storage@0.10.0
  - @stackra/console@0.10.0
  - @stackra/container@0.10.0
  - @stackra/validation@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [be4a198]
- Updated dependencies [9bb5d55]
- Updated dependencies [e80a99b]
- Updated dependencies [2e43c48]
- Updated dependencies [f9c825d]
  - @stackra/console@0.9.0
  - @stackra/validation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/container@0.9.0
  - @stackra/storage@0.9.0
  - @stackra/config@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/storage@0.8.0
  - @stackra/console@0.8.0
  - @stackra/config@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/storage@0.7.1
  - @stackra/console@0.7.1
  - @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Patch Changes

- @stackra/storage@0.7.0
  - @stackra/console@0.7.0
  - @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- @stackra/storage@0.6.1
  - @stackra/console@0.6.1
  - @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/validation@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [2256bf6]
- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [4fcb66d]
  - @stackra/console@0.6.0
  - @stackra/storage@0.6.0
  - @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/storage@0.5.1
  - @stackra/console@0.5.1
  - @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- @stackra/storage@0.5.0
  - @stackra/console@0.5.0
  - @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/validation@0.5.0

## 0.4.0

### Minor Changes

- 9c8d108: Packages contribute console commands, and gen collects them per member (STA-1731). `@stackra/console` audits a
  command declared `audit: true` through the `CommandAudit` port (refused before it runs when no sink is ready; secret
  values redacted). gen records commands in the manifest, merges hosted packages' commands, refuses
  `command_collision`, and writes `#stackra/commands` and a console entry that `stackra console <member>` runs. First
  commands: `db:migrate`, `db:rollback`, `db:status`, `db:seed`, `tenant:list`, `tenant:create` (with a
  `TenantDirectory` port), `cache:clear` (the `Cache` port gains `flush`), `queue:work`, `queue:failed` and
  `queue:retry`; `@stackra/access-log` stores command audit entries (`STACKRA_COMMAND_AUDIT_SCOPE`).

### Patch Changes

- Updated dependencies [0b660e0]
- Updated dependencies [9c8d108]
- Updated dependencies [3c30885]
- Updated dependencies [ef987d9]
- Updated dependencies [a8c358a]
- Updated dependencies [c9cf778]
- Updated dependencies [1856ee0]
- Updated dependencies [ca7d004]
- Updated dependencies [eccdaf0]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
  - @stackra/validation@0.4.0
  - @stackra/console@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0
  - @stackra/storage@0.4.0
  - @stackra/config@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/storage@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [9085c41]
  - @stackra/contracts@0.2.0
  - @stackra/storage@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- c547718: Add the decided `Cache` drivers behind the existing port: `StorageCacheDriver` (`storage`, `.`) over the client storage
  `cache` area, `ValkeyCacheDriver` (`valkey`, new `./node` entry) over a Valkey server named by the `CACHE_VALKEY_URL`
  secret, and `WorkersCacheDriver` (`workers`, new `./worker` entry) over the Workers KV namespace bound under
  `cache.workers.binding`. Each keeps namespaced keys, expiry on the `Clock`, the covering `forget` and per-process
  single-flight. `CacheConfig` gains `driver`, `valkeyUrl`, `valkey.keyPrefix` and `workers.binding`. No Encore cache
  driver: see the README.
- d72a734: Add `CacheHealthIndicatorDriver`, the `HealthIndicator` named `cache` that reads one never-written key, and the `health` field of `CacheConfig` (probe timeout `PT2S`, `critical`) (STA-1379).
- 2787c1e: Add `@stackra/cache`, the cache of the programming model v3.1: the `Cache` port (`get`, `put`, `remember`, `forget`;
  exported from `./contracts` only), where `remember` shares one load between concurrent callers and `forget` drops a key
  and every key it covers; `CacheKey.of(Model, ...parts)`, the only maker of a key; the `CacheNamespace` port that every
  driver puts in front of each key, with `SharedCacheNamespaceDriver` as its default; `MemoryCacheDriver` (least recently
  read dropped past the bound, expiry from the `Clock`); and the `CacheConfig` configuration (`cache.cache`,
  `maxEntries`) with its shipped schema `CacheConfig$`.
- 4502f57: Add the `postgres` driver of `Cache` (`PostgresCacheDriver`, `./node`) for services with no Valkey: entries and tag
  members in two unlogged tables in `postgres.schema` (default `cache`), a prefix `forget` over the "C"-collated primary
  key, and a bounded sweep of dead rows per write (`postgres.sweep`, default 100). Its statements run through the new
  `CacheSql` port (`./contracts`), which @stackra/database binds; `postgresCacheTables(schema)` gives the create
  statements for the migration (STA-1438).
- bc4acfc: `Cache` gains tags and `forgetTag(tag)` (`put` and `remember` take `{ tags }`), stale-while-revalidate
  (`remember(..., { stale })`), one fill across instances (`remember(..., { lock: true })` over the new `CacheLock` port)
  and lifetime jitter (`cache.jitter`), plus the `CacheMetrics` port with the `none`, `counting` and `logger` drivers
  (`cache.metrics`). Every driver now runs one shared `storedCache` over an entry store; the Valkey driver indexes keys
  and tags in sorted sets, so `forget` no longer walks `SCAN` and no command touches two keys. New config fields `lock`,
  `metrics`, `jitter` and `fill` (`wait`, `poll`). The driver constructors take the `CacheMetrics` port (and the Valkey and
  Workers drivers the `CacheLock` port). `@stackra/locking` ships `LocksCacheLockDriver` (`cache.lock: locks`) and now
  depends on `@stackra/cache`. `@stackra/actions`' test fakes implement `forgetTag` (STA-1435).
- acff14a: Erasure fan-out, cache and AI parts (data-layer gaps gov6 and ca16; STA-1444). `CacheKey.subject(id)` is the subject
  tag (`~subject:<id>`) every entry holding a person's data carries, so an erasure drops them with
  `forgetTag(CacheKey.subject(id))`. `ConversationStore.forget(principalId)` erases a principal's conversations and their
  messages in the memory and Postgres drivers; a message under a legal hold stays with its conversation.
- 376a093: Add `ScopeCacheNamespaceDriver`, the `scope` driver of the `CacheNamespace` port: cache keys sit behind the running
  call's scope id (`""` for a platform call or outside every call). `CacheConfig` gains `namespace`
  (`DriverName<CacheNamespace>`, `shared` by default), which selects the namespace driver, and `CacheNamespace` carries
  the `cache.CacheNamespace` port key. A conformance test runs every `Cache` driver with two namespaces (ADR 0150
  enforcement, STA-1442). New dependencies of `@stackra/scope`: `@stackra/actions`, `@stackra/cache`.

### Patch Changes

- 483eb44: Add the `Cached({ ttl })` model trait and `cacheTtlOf` (@stackra/model; a model with encrypted fields is refused).
  `CrudService.findOne` and `findOneOrFail` by `{ id }` alone, outside a transaction and with no visibility condition,
  read a `Cached` model's row through the shared `Cache` (MikroORM's result cache over `EntityResultCacheAdapter`, set by
  `PostgresDatabaseDriver`), keyed by `CacheKey.of(Model, id, scopeId, scopeNodeId)`. New `CacheInvalidationService`, an
  outbox change consumer that forgets `CacheKey.of(Model, id)` after every committed change. @stackra/database now
  depends on `@stackra/cache` (data-layer gaps ca4, ca5, cdc10; STA-1431).
- 038966e: Rule-gap B-1, B-2 and B-5 (stackra-230, owner D11). `base.jsonc` now has no warn level left: the `suspicious`
  category and `react/exhaustive-deps` are `error`, and every warning they raised (81) is fixed or carries a reasoned
  disable. `unicorn/no-array-sort` is on (a bare `x.sort();` statement passes; tests are off), with
  `no-promise-executor-return`, `unicorn/prefer-code-point`, `unicorn/prefer-structured-clone` and `unicorn/prefer-spread`.
  
  The packages listed change no API. toSorted and toReversed are ES2023 and the base lib is ES2022, so a TypeScript site
  that sorts or reverses an array it just built carries a reasoned disable; the Node-only `.mjs` tools use toSorted.
  Promise executors have block bodies; `String.fromCharCode` is `String.fromCodePoint`; byte-level `charCodeAt`, hashes
  and deliberate JSON round trips keep their form with a reason; typed-array `.slice()` copies are `new Uint8Array(x)`.
- 0a7eaf1: Lint: the rule-gap B-3 autofix sweep (stackra-231, owner D11). `@stackra/oxlint-config` turns on
  `unicorn/numeric-separators-style`, `unicorn/switch-case-braces`, `unicorn/prefer-string-replace-all` and
  `unicorn/catch-error-name` at `error`. `unicorn/number-literal-case` stays off: it wants uppercase hex digits and oxfmt
  prints them lowercase, so the two would fight.
  
  The packages listed change no API and no behaviour. Long numeric literals carry `_` separators, every `case` body is a
  block, `.replace(/x/g, ...)` is `.replaceAll(...)` (a plain string where the pattern was a plain string), and a caught
  error is named `error`, or `<name>Error` where an outer `error` is in scope. Log and error `cause` fields keep their key.
- abb1d69: Lint: rule-gap B-4 (stackra-232, owner D11). `@stackra/oxlint-config` turns on
  `typescript/method-signature-style` with `"property"` at `error`. A method signature in an interface or type literal is
  checked bivariantly even under `strictFunctionTypes`, so a driver could accept a narrower argument than its port
  promises. Every port, type and augmentation in the packages listed now spells its members as properties
  (`find: (id: string) => Promise<T>`), which TypeScript checks strictly.
  
  No runtime change. The type surface is stricter: an implementation, fake or object literal whose parameter is narrower
  than the port's now fails to typecheck, as it always should have. Module augmentations (`Matchers<R>`, `Blueprint`,
  `TestingModuleBuilder`, `TestingApp`) use the same property form.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [ae3d280]
- Updated dependencies [2787c1e]
- Updated dependencies [a1fd4d6]
- Updated dependencies [e7a388a]
- Updated dependencies [e0f2fc8]
- Updated dependencies [1a7597c]
- Updated dependencies [2787c1e]
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [396e384]
- Updated dependencies [914465a]
- Updated dependencies [59ac846]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [8992b7a]
- Updated dependencies [d156aa8]
- Updated dependencies [2787c1e]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
  - @stackra/config@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/storage@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
