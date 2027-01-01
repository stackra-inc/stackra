# @stackra/filesystem

## 0.39.0

### Patch Changes

- @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/errors@0.39.0
  - @stackra/validation@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/errors@0.38.0
  - @stackra/validation@0.38.0

## 0.37.1

### Patch Changes

- @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1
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

- befec98: The `s3` disk moves an object above 5 GiB. One `CopyObject` copies at most 5 GiB, so `move` now asks the object's size
  first and copies a larger one as a multipart upload of 512 MiB ranges (`UploadPartCopy`; larger ranges when 10,000 parts
  would not reach the end). The copy keeps the content type, the cache, disposition, encoding and language headers and the
  user metadata, copies each range only while the source keeps the ETag it was asked with, and is aborted on any failure,
  leaving the source in place. A move up to 5 GiB is one `CopyObject` as before, after one extra HEAD request.
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [e8c0bf2]
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/container@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/errors@0.37.0

## 0.36.1

### Patch Changes

- @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/errors@0.36.1
  - @stackra/validation@0.36.1

## 0.36.0

### Patch Changes

- Updated dependencies [b9a59f8]
  - @stackra/config@0.36.0
  - @stackra/errors@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Minor Changes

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
- 8e0fd54: Postgres through Hyperdrive and the R2 disk for the Cloudflare Workers target (ADR 0542).
  
  - `@stackra/database/worker`: `HyperdriveDatabaseDriver` (`database.driver: hyperdrive`) connects once per isolate with
    no socket and opens each invocation's own connections from the Hyperdrive binding (`hyperdriveInvocation`), at most
    `database.hyperdrive.connections` (new, default 4). Scope settings and the configured timeouts are set inside each
    transaction with `set_config(..., true)`, so nothing reaches the next transaction on a pooled connection. A
    `waitUntil` task wrapped in `hyperdriveInvocation` keeps the invocation's connections open until it ends.
  - `assertDirectConnection` now guards `openMigrationSession`, `openSeedSession` and `migrate`: a Hyperdrive host
    (`database.hyperdrive.pooledHosts`) or a pooler option in the connection string is refused before anything connects.
    `DatabaseRunner` takes the configured pooled hosts and passes them to `migrate`, `rollback`, `status` and the seed
    sessions. A direct URL works as before.
  - The idempotency and rate-limit stores, health indicator, query budget, replica reads, unit of work, query observer,
    primary connection resolver and hold registry drivers are marked as also running on the Workers target.
  - `runDatabaseConformance` and `databaseConformanceSql` (`./testing`) run the shared `Database` suite.
  - `@stackra/filesystem/worker`: `R2FileSystemDriver` (`filesystem.disk: r2`) streams reads and multipart writes, moves
    by copy then delete, and presigns SigV4 URLs with WebCrypto when `filesystem.r2.presign` is `s3`, reading the token
    from the secret store under `filesystem.r2.credentials` (new).
  - `runFileSystemConformance` (`./testing`) runs the shared `FileSystem` suite; the `fs.content-type` case is new.

### Patch Changes

- Updated dependencies [a1f251b]
- Updated dependencies [31613c2]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/config@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/container@0.35.0
  - @stackra/errors@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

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
- Updated dependencies [422f765]
- Updated dependencies [5ef9f71]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [8a465a8]
- Updated dependencies [e4c3068]
- Updated dependencies [5d0e7b5]
- Updated dependencies [7b5bc58]
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
- Updated dependencies [fd33bf4]
  - @stackra/config@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/errors@0.34.0
  - @stackra/container@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/errors@0.33.1
  - @stackra/validation@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/errors@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
  - @stackra/config@0.32.0
  - @stackra/errors@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/errors@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Minor Changes

- 8084b3a: `FileSystem.write` (and `writeStream`) take `retainUntil`: the file is kept unchangeable until then (WORM). The `s3` disk
  stores it under Object Lock in COMPLIANCE mode, which needs a bucket created with Object Lock on. The memory and local
  disks record it and refuse a write, move or delete before then with `FileRetainedError`. The Encore bucket, GCS and Expo
  disks refuse a retained write with `RetentionUnsupportedError` rather than store an unprotected file.

### Patch Changes

- a03990d: The committed manifests catch up with the source: `stackra gen` regenerated them from current main, so
  `stackra gen --check` is clean before the release.
- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [0394e56]
- Updated dependencies [8c17109]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
  - @stackra/contracts@0.30.0
  - @stackra/errors@0.30.0
  - @stackra/container@0.30.0
  - @stackra/config@0.30.0
  - @stackra/validation@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
  - @stackra/container@0.29.0
  - @stackra/config@0.29.0
  - @stackra/errors@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/errors@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/errors@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/errors@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/errors@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/errors@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/errors@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/errors@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0
  - @stackra/errors@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/config@0.20.0
  - @stackra/errors@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Minor Changes

- cb26737: Secrets now come from SOPS files keyed by Google Cloud KMS, not Infisical (ADR 0525). `@stackra/config` no longer
  ships the Infisical secret store: `InfisicalSecretStoreDriver`, `InfisicalConfig`, `InfisicalConfig$` and
  `InfisicalOptions` are removed, with the `infisical` candidate of the `SecretStore` port and the
  `INFISICAL_CLIENT_ID` and `INFISICAL_CLIENT_SECRET` env rows. The `SecretStore` candidates are now `memory` and
  `aws_secrets_manager`; a deployed runtime still reads the platform's own store through `envSecrets`. Re-run
  `stackra gen` after upgrading so a committed `stackra.manifest.json` drops the `infisical` candidate. The other
  packages only update comments and docs that named Infisical as the runtime store.

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0
  - @stackra/config@0.19.0
  - @stackra/container@0.19.0
  - @stackra/errors@0.19.0
  - @stackra/validation@0.19.0

## 0.18.1

### Patch Changes

- @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/errors@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/errors@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/errors@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/errors@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Patch Changes

- @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/errors@0.17.0
  - @stackra/validation@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/config@0.16.0
  - @stackra/errors@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/errors@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/errors@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/errors@0.14.3
  - @stackra/validation@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/config@0.14.2
  - @stackra/errors@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/errors@0.14.1
  - @stackra/validation@0.14.1

## 0.14.0

### Patch Changes

- @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/errors@0.14.0
  - @stackra/validation@0.14.0

## 0.13.0

### Patch Changes

- @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/errors@0.13.0
  - @stackra/validation@0.13.0

## 0.12.0

### Patch Changes

- @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/errors@0.12.0
  - @stackra/validation@0.12.0

## 0.11.1

### Patch Changes

- @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/errors@0.11.1
  - @stackra/validation@0.11.1

## 0.11.0

### Patch Changes

- @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/errors@0.11.0
  - @stackra/validation@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/errors@0.10.0
  - @stackra/container@0.10.0
  - @stackra/validation@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [e80a99b]
- Updated dependencies [2e43c48]
- Updated dependencies [f9c825d]
  - @stackra/validation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/container@0.9.0
  - @stackra/config@0.9.0
  - @stackra/errors@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/config@0.8.0
  - @stackra/errors@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/errors@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Patch Changes

- @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/errors@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/errors@0.6.1
  - @stackra/validation@0.6.1

## 0.6.0

### Patch Changes

- @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/errors@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/errors@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/errors@0.5.0
  - @stackra/validation@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [0b660e0]
- Updated dependencies [9c8d108]
- Updated dependencies [3c30885]
- Updated dependencies [c9cf778]
- Updated dependencies [1856ee0]
- Updated dependencies [ca7d004]
- Updated dependencies [eccdaf0]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
  - @stackra/validation@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0
  - @stackra/config@0.4.0
  - @stackra/errors@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/errors@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [2d5a888]
- Updated dependencies [9085c41]
  - @stackra/errors@0.2.0
  - @stackra/contracts@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- d156aa8: Rename the `./electron` entry to `./desktop` (ADR 0345 decision 9). Import `ElectronFileSystemDriver` from
  `@stackra/filesystem/desktop`; the `ElectronFileSystem` alias is gone.
- 6dd5245: Add the `./native` entry with `ExpoFileSystemDriver` (`disk: expo`): an Expo app keeps files on the phone under
  `<documents>/<root>` through `expo-file-system`, an optional peer, with writes through a cache file so a crash never
  leaves half a file. `memory` stays the default disk, so a target without the native driver keeps files in memory.
- a289662: Add the Google Cloud Storage disk: `GcsFileSystemDriver` in `./node` (`disk: gcs`), with the `filesystem.gcs`
  settings (`bucket`, `projectId`), V4 signed temporary URLs and Application Default Credentials, for the in-country
  GCP environments of ADR 0354.
- d72a734: Add `FilesystemHealthIndicatorDriver`, the `HealthIndicator` named `filesystem` that asks the disk whether `health.path` exists, and the `health` field of `FilesystemConfig` (probe timeout `PT2S`, `critical`, `path`) (STA-1379).
- 2787c1e: Add `@stackra/filesystem`, the server disks of the programming model v3.1: the `FileSystem` port (`exists`, `read`,
  `write`, `delete`, `list`, `stat`, `url`, `temporaryUrl`) in `./contracts`, with `FileStat`, `WriteOptions` and the
  `EncoreBucket` port; `FilesystemConfig` (key `filesystem`: `disk`, `root`, `url`, `s3`) with its shipped schema
  `FilesystemConfig$`, `MemoryFileSystemDriver` and `FileNotFoundError` in `.`; `LocalFileSystemDriver` (atomic writes),
  `S3FileSystemDriver` (AWS S3, Cloudflare R2, MinIO; presigned temporary URLs; credentials from the AWS SDK chain) and
  `EncoreBucketFileSystemDriver` (no `encore.dev` import) in `./node`; and `ElectronFileSystemDriver`, also exported as
  `ElectronFileSystem`, in `./electron`. Every driver refuses a key that reaches outside the disk.
- 20f3fe9: `FileSystem` gains `move(from, to)` and `signUpload(path, { contentType, expiresIn })`, folded in from media's
  `MediaDisk` (ADR 0465). `move` reads, writes and deletes by default; the memory (map move), local (rename), S3 (copy
  and delete) and GCS (the store's move) disks override it. `signUpload` refuses by default; the memory, S3/R2 (SigV4
  PUT, content type signed, no checksum), GCS (V4 PUT, content type signed) and Encore bucket (`signedUploadUrl`) disks
  sign. New types `SignedUpload` and `UploadRequest` in `./contracts`; `EncoreBucket` gains `signedUploadUrl`, which
  gen's generated bucket driver must forward. `MemoryFileSystemDriver` gains `receive` (the store's side of a signed
  `PUT`) and serves URLs from `https://files.invalid` when `filesystem.url` is unset.
- 6919ebd: Add `FileSystem#writeStream(key, source, options)` (ADR 0413): a `ReadableStream` or async iterable of bytes or
  strings. The `s3` disk (S3, R2, MinIO) uploads in 8 MiB multipart parts and aborts on failure; every other disk buffers
  into `write`. A failing stream stores nothing.
- 37e1aa8: Round C. gen: lazy catalogue loaders and `loadMessages(locale)` in the generated I18n (only runtime dependencies bring
  lang); event wire names stay `<module>.<name>.v<n>` and a prefixed name is refused (`event_name_prefixed`); a service
  subscribes its own topics into its inbox for local listeners; the coverage-audit refusals (`checkConventions` and
  friends). i18n: `loadMessages` with the ar-SA, ar, en fallback chain. Packages that ship `assets/lang` export
  `./assets/*`. tenancy: `belongsToTenant({ nullable: true })` compiles through `equalsOrUnset`. workflow: `ServiceAcked`
  carries `KeptRecords` (migration 0008). identity: app-approval sign-in and step-up with number matching and QR.
  filesystem: `readStream` on every disk. content: custom fields per runtime subtype (migration 0004); `ContentModule`
  exports `RevisionService`. actions: `RateLimitBudget` port sizes the area bucket. licensing: `LicenceIssuer` port with
  Keygen and memory drivers, install key signer and signed usage reports.

### Patch Changes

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
- Updated dependencies [2787c1e]
- Updated dependencies [26f40ad]
- Updated dependencies [20f3fe9]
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
- Updated dependencies [3b19f6d]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
  - @stackra/config@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/errors@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
