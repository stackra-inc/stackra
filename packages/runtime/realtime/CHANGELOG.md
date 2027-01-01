# @stackra/realtime

## 0.39.0

### Patch Changes

- @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/errors@0.39.0
  - @stackra/events@0.39.0
  - @stackra/transport@0.39.0
  - @stackra/validation@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/errors@0.38.0
  - @stackra/events@0.38.0
  - @stackra/transport@0.38.0
  - @stackra/validation@0.38.0

## 0.37.1

### Patch Changes

- @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1
  - @stackra/events@0.37.1
  - @stackra/transport@0.37.1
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
- Updated dependencies [7d6999a]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [e8c0bf2]
- Updated dependencies [59bd64d]
- Updated dependencies [7743733]
- Updated dependencies [8e10606]
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/container@0.37.0
  - @stackra/transport@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/events@0.37.0
  - @stackra/errors@0.37.0

## 0.36.1

### Patch Changes

- @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/errors@0.36.1
  - @stackra/events@0.36.1
  - @stackra/transport@0.36.1
  - @stackra/validation@0.36.1

## 0.36.0

### Patch Changes

- Updated dependencies [b9a59f8]
  - @stackra/config@0.36.0
  - @stackra/errors@0.36.0
  - @stackra/transport@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/events@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Minor Changes

- 8e0fd54: Fill the Workers realtime target of ADR 0542 (STA-3397). `DurableObjectRealtimeDriver` (`realtime.driver:
  durable_object`) publishes each broadcast to the `RealtimeRoomObject` of its channel's audience, which holds the
  sockets with the WebSocket hibernation API and delivers to the sessions that may receive it; a principal's own channel
  also reaches that principal's subscribers in their tenant objects. `RealtimeRoomObject` serves document rooms with the
  same protocol, caps and close codes as `RealtimeRooms`, keeps presence across hibernation, redeems each token once and
  closes expired and idle sockets from an alarm. `routeRealtimeUpgrade` opens the token and forwards a WebSocket upgrade
  on `realtime.durableObject.path` (and its `/room` path) to the right object. A new `RealtimeTokenSeal` port decides
  where a token's claims live, chosen by `realtime.tokenSeal`: `process` (the default) keeps today's in-process tokens,
  and `hmac` (`HmacRealtimeTokenSealDriver`, with the `REALTIME_TOKEN_KEY` secret) seals them into the token so any
  Workers isolate can redeem it; `durable_object` and `hmac` go together, and a mismatch stops the boot with a
  `TypeError` naming both settings. The room key, message check, caps and close codes are now shared pure functions, with
  the engine's behaviour as before. `runRealtimeDriverConformance` is filled with its four cases and exported with
  `REALTIME_CONFORMANCE_PERMISSION`.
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
- Updated dependencies [a1f251b]
- Updated dependencies [31613c2]
- Updated dependencies [5143aaf]
- Updated dependencies [5143aaf]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/config@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/events@0.35.0
  - @stackra/container@0.35.0
  - @stackra/errors@0.35.0
  - @stackra/transport@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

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
  - @stackra/events@0.34.0
  - @stackra/transport@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/errors@0.33.1
  - @stackra/events@0.33.1
  - @stackra/transport@0.33.1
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
  - @stackra/events@0.33.0
  - @stackra/transport@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
  - @stackra/config@0.32.0
  - @stackra/errors@0.32.0
  - @stackra/transport@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/events@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/errors@0.31.0
  - @stackra/events@0.31.0
  - @stackra/transport@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Minor Changes

- 0bf0a7f: Collaboration rooms are hosted with no hand wiring. A model declares `@Collaborative({ view, edit })`, and a service
  that declares `@stackra/collaboration` serves `collaboration.room.token@1` (the checked one-time room token: the record
  in the caller's tenant, its view permission, `LiveCollaborationEntitlement` for the scope, `mayEdit` from its edit
  permission), `collaboration.room.publish@1` and `RoomController`, the room's event stream at `REALTIME_ROOM_PATH`,
  through the package's new root `CollaborationModule`. `RoomMemberRole` (`collaboration.room_member`) grants the two L2 room
  permissions. A client binds `RoomTokens` to `ClientRoomTokensDriver` over its
  `DynamicClient`.
  
  `RoomGrant.recheckEdit` (realtime): the room asks the edit right again before relaying each `update`, so a permission
  revoked mid-session drops the member's next edit; `RoomMember.publish` returns a promise for such an update.
  
  Gen: a package manifest lists its raw controllers in `services` with their `path`; a host binds a hosted package's
  controllers, and its Encore `api.ts` serves a hosted package's actions, queries and controllers (the package needs an
  authored root module); `endpoint_collision` also counts raw controllers (own and hosted, any method, a trailing `/*`
  covering what is under it); the generated HTTP adapter streams answer bodies instead of buffering them.

### Patch Changes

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
  - @stackra/events@0.30.0
  - @stackra/transport@0.30.0
  - @stackra/validation@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
  - @stackra/container@0.29.0
  - @stackra/config@0.29.0
  - @stackra/errors@0.29.0
  - @stackra/events@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/transport@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/errors@0.28.0
  - @stackra/events@0.28.0
  - @stackra/transport@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/errors@0.27.0
  - @stackra/events@0.27.0
  - @stackra/transport@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/errors@0.26.0
  - @stackra/events@0.26.0
  - @stackra/transport@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/errors@0.25.0
  - @stackra/events@0.25.0
  - @stackra/transport@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/errors@0.24.0
  - @stackra/events@0.24.0
  - @stackra/transport@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/errors@0.23.0
  - @stackra/events@0.23.0
  - @stackra/transport@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- Updated dependencies [acbee14]
  - @stackra/events@0.22.0
  - @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/errors@0.22.0
  - @stackra/transport@0.22.0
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
  - @stackra/events@0.21.0
  - @stackra/transport@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/config@0.20.0
  - @stackra/errors@0.20.0
  - @stackra/events@0.20.0
  - @stackra/transport@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0
  - @stackra/config@0.19.0
  - @stackra/container@0.19.0
  - @stackra/errors@0.19.0
  - @stackra/events@0.19.0
  - @stackra/transport@0.19.0
  - @stackra/validation@0.19.0

## 0.18.1

### Patch Changes

- @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/errors@0.18.1
  - @stackra/events@0.18.1
  - @stackra/transport@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/errors@0.18.0
  - @stackra/events@0.18.0
  - @stackra/transport@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/errors@0.17.2
  - @stackra/events@0.17.2
  - @stackra/transport@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/errors@0.17.1
  - @stackra/events@0.17.1
  - @stackra/transport@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Patch Changes

- @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/errors@0.17.0
  - @stackra/events@0.17.0
  - @stackra/transport@0.17.0
  - @stackra/validation@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/config@0.16.0
  - @stackra/errors@0.16.0
  - @stackra/events@0.16.0
  - @stackra/transport@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/errors@0.15.0
  - @stackra/events@0.15.0
  - @stackra/transport@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/errors@0.14.4
  - @stackra/events@0.14.4
  - @stackra/transport@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/errors@0.14.3
  - @stackra/events@0.14.3
  - @stackra/transport@0.14.3
  - @stackra/validation@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/config@0.14.2
  - @stackra/errors@0.14.2
  - @stackra/events@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/transport@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/errors@0.14.1
  - @stackra/events@0.14.1
  - @stackra/transport@0.14.1
  - @stackra/validation@0.14.1

## 0.14.0

### Patch Changes

- @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/errors@0.14.0
  - @stackra/events@0.14.0
  - @stackra/transport@0.14.0
  - @stackra/validation@0.14.0

## 0.13.0

### Patch Changes

- @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/errors@0.13.0
  - @stackra/events@0.13.0
  - @stackra/transport@0.13.0
  - @stackra/validation@0.13.0

## 0.12.0

### Patch Changes

- @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/errors@0.12.0
  - @stackra/events@0.12.0
  - @stackra/transport@0.12.0
  - @stackra/validation@0.12.0

## 0.11.1

### Patch Changes

- @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/errors@0.11.1
  - @stackra/events@0.11.1
  - @stackra/transport@0.11.1
  - @stackra/validation@0.11.1

## 0.11.0

### Patch Changes

- @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/errors@0.11.0
  - @stackra/events@0.11.0
  - @stackra/transport@0.11.0
  - @stackra/validation@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/errors@0.10.0
  - @stackra/container@0.10.0
  - @stackra/events@0.10.0
  - @stackra/transport@0.10.0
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
  - @stackra/events@0.9.0
  - @stackra/transport@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/config@0.8.0
  - @stackra/errors@0.8.0
  - @stackra/events@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/transport@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/errors@0.7.1
  - @stackra/events@0.7.1
  - @stackra/transport@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Patch Changes

- @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/errors@0.7.0
  - @stackra/events@0.7.0
  - @stackra/transport@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/errors@0.6.1
  - @stackra/events@0.6.1
  - @stackra/transport@0.6.1
  - @stackra/validation@0.6.1

## 0.6.0

### Patch Changes

- @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/errors@0.6.0
  - @stackra/events@0.6.0
  - @stackra/transport@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/errors@0.5.1
  - @stackra/events@0.5.1
  - @stackra/transport@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/errors@0.5.0
  - @stackra/events@0.5.0
  - @stackra/transport@0.5.0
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
- Updated dependencies [90f55b1]
- Updated dependencies [688cf0c]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
- Updated dependencies [79dc807]
- Updated dependencies [5fc0db7]
  - @stackra/validation@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0
  - @stackra/events@0.4.0
  - @stackra/config@0.4.0
  - @stackra/errors@0.4.0
  - @stackra/transport@0.4.0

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
  - @stackra/events@0.3.0
  - @stackra/transport@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [2d5a888]
- Updated dependencies [9085c41]
  - @stackra/errors@0.2.0
  - @stackra/contracts@0.2.0
  - @stackra/transport@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/events@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- 396e384: Packages ship their `stackra.manifest.json` (listed in `files`), and the manifest gains a `config` section that gen
  reads for package config rows instead of the `*Config` name suffix. `stackra gen --check` refuses an unshipped manifest
  (`manifest_unshipped`). New memory drivers: `ConnectionStore` (integrations), `ScopeResolver` (scope),
  `RealtimeFanout` (realtime), `ErrorReporter` (errors), `SecretStore` (config) and `FlagProvider` (feature-flags).
  Generated file headers keep ` *` on continuation lines, so every generated header changes on the next regeneration.
- b2607b5: Add the `RealtimeFanout` port with the local and Valkey pub/sub drivers (`./node`), `RealtimeRelay` across instances,
  and the collaboration rooms of ADR 0346: `RealtimeRooms` (room tokens, stamped senders, caps, `room_limit_reached`),
  `REALTIME_ROOM_PATH`, and the `fanout` and `rooms` fields of `RealtimeConfig`.
- d72a734: Add `RealtimeHealthIndicatorDriver`, the `HealthIndicator` named `realtime` that publishes a zero member count for a probe room through the fan-out, and the `health` field of `RealtimeConfig` (probe timeout `PT2S`, `critical`) (STA-1379).
- 2787c1e: Add `@stackra/realtime`, which pushes live, data-free refreshes from a service to the sessions allowed to see them.
  
  On the server, `RealtimeHub` issues one-time subscribe tokens for verified sessions and holds the live connections.
  It checks the permission, the channel's principal or tenant and the realm (`channelRealms`) before every delivery, and
  it closes each connection when its token expires. `RealtimeBroadcaster` turns a committed integration event into a
  refresh on the channel derived from its broadcast audience: `tenant.{scopeId}.<module>`, or
  `principal.{principalId}.<module>` by default. The refresh carries only the wire name and the occurrence id, never the
  payload. The `RealtimeDriver` port (`./contracts`) has three drivers: `MemoryRealtimeDriver`, `SseRealtimeDriver`
  (a `text/event-stream` response with heartbeats) and `WebSocketRealtimeDriver` (sockets, with the SSE fallback).
  
  On the client, `RealtimeConnection` connects with a fresh token on every attempt and reconnects with capped, jittered
  backoff. When configured, it suspends in the background and resumes on foreground. It hands each refresh to the
  listeners of its event class. The `RealtimeTransport` port has two drivers: `WebsocketRealtimeTransportDriver`, which
  falls back to server-sent events, and `MemoryRealtimeTransportDriver`.
  
  The package also adds the `RealtimeConfig` configuration (`realtime`) with its shipped schema `RealtimeConfig$`,
  `RealtimeStatus`, `REALTIME_PATH`, `useRealtimeConnection` and `useSubscription` (`./react`), and `fakeRealtime`
  (`./testing`).
  
  `liveQueryRoutes` derives the routes of a live query's refresh (a query with `cache.invalidateOn`, every offline
  `replica:` query among them): one per invalidating event, on that event's module channel, under the query's own
  permission and audience, so the broadcaster carries the data-free refresh that makes `@stackra/query` refetch the
  query or refresh its replica by change cursor.
- 6d0152d: Rooms: `RealtimeRooms.stream(request)` serves a member over server-sent events when its socket cannot open; every
  `welcome` frame carries the membership's publish `key`, and `publishFrom(key, principalId, message)` relays a stream
  member's message (from `collaboration.room.publish`) on whichever instance holds it, through the new `room-publish`
  fanout message. The member cap counts every instance (`rooms.countAcrossInstances`, on by default) from the counts the
  instances fan out (`room-members`, and `members` on room frames). Venue relay: the `lan` `RealtimeLocalRelay` driver
  (`LanRealtimeLocalRelayDriver`, `./node`) hosts and discovers a local-network relay, keyed by the
  `REALTIME_LOCAL_RELAY_KEY` secret, with the `localRelay*` settings. A `RoomFrame` welcome now requires `key`.
- 150fa18: `maxBackoffSeconds: number` becomes `maxBackoff: Duration` (default `Duration.seconds(30)`, at least one second);
  the reconnect wait is the contracts `backoffDelay` with the same 1 s doubling and equal jitter. (stackra-223)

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
- abb1d69: Lint: rule-gap B-4 (stackra-232, owner D11). `@stackra/oxlint-config` turns on
  `typescript/method-signature-style` with `"property"` at `error`. A method signature in an interface or type literal is
  checked bivariantly even under `strictFunctionTypes`, so a driver could accept a narrower argument than its port
  promises. Every port, type and augmentation in the packages listed now spells its members as properties
  (`find: (id: string) => Promise<T>`), which TypeScript checks strictly.
  
  No runtime change. The type surface is stricter: an implementation, fake or object literal whose parameter is narrower
  than the port's now fails to typecheck, as it always should have. Module augmentations (`Matchers<R>`, `Blueprint`,
  `TestingModuleBuilder`, `TestingApp`) use the same property form.
- 65f5ac1: Turn on the rule-gap cheap set (stackra-229, owner D11): `@stackra/oxlint-config` adds `no-console` for package
  source, the `ban-ts-comment` rules (`@ts-expect-error` only in tests, with a description), about 30 bug-catchers and
  autofixes at error, and the react, jsx-a11y and small React rules on every `.tsx` file. The other packages fix the
  sites these rules flag: `Set` lookups, date clones, merged imports, explicit button types, stable default props and
  reasoned disables. `twiml`, `renderHtml` and `resolveDocument` now throw a `TypeError` on an unknown instruction or
  block kind instead of emitting nothing for it.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [0abe92d]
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
- Updated dependencies [cc8db5e]
- Updated dependencies [e7a388a]
- Updated dependencies [2787c1e]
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
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [37e1aa8]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [2787c1e]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
  - @stackra/events@0.1.0
  - @stackra/config@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/errors@0.1.0
  - @stackra/transport@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
