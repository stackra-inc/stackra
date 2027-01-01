# @stackra/outbox

## 0.39.0

### Patch Changes

- @stackra/actions@0.39.0
  - @stackra/versioning@0.39.0
  - @stackra/database@0.39.0
  - @stackra/model@0.39.0
  - @stackra/console@0.39.0
  - @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/errors@0.39.0
  - @stackra/events@0.39.0
  - @stackra/validation@0.39.0
  - @stackra/locking@0.39.0
  - @stackra/queue@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
- Updated dependencies [a77a7f3]
  - @stackra/contracts@0.38.0
  - @stackra/actions@0.38.0
  - @stackra/versioning@0.38.0
  - @stackra/database@0.38.0
  - @stackra/model@0.38.0
  - @stackra/console@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/errors@0.38.0
  - @stackra/events@0.38.0
  - @stackra/validation@0.38.0
  - @stackra/locking@0.38.0
  - @stackra/queue@0.38.0

## 0.37.1

### Patch Changes

- @stackra/actions@0.37.1
  - @stackra/versioning@0.37.1
  - @stackra/database@0.37.1
  - @stackra/model@0.37.1
  - @stackra/console@0.37.1
  - @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1
  - @stackra/events@0.37.1
  - @stackra/validation@0.37.1
  - @stackra/locking@0.37.1
  - @stackra/queue@0.37.1

## 0.37.0

### Patch Changes

- 7345f08: `EventPublisher` now has a config selector, `outbox.publisher` (`broker` by default, or `inbox`), so `stackra gen` no longer refuses a service on `@stackra/outbox` sent to `cloudflare-workers` with `worker_driver_not_loadable outbox.EventPublisher` (STA-3846). Before, the port had no config field to select a driver, so gen could not tell which of `broker` and the Node-only `inbox` a Worker would run. Now the Workers wiring lists `broker` under the selector: the relay's minute Cron Trigger publishes each due outbox row through it to Cloudflare Queues (`queue.broker.driver: cloudflare_queues`), with the event id as the message id, and a failed send leaves the row in the outbox for its backoff. A Workers environment that selects `inbox` is refused. The Workers preset (`WORKERS_SERVICE_CONFIG`) now sets `outbox.publisher: broker`. On the engine, a service that sets nothing publishes through `broker` too, which carries events only once `queue.broker.driver` names a real carrier (`topic`, `valkey`, `cloudflare_queues`): its default, `memory`, is an in-process broker no inbox hears, so gen refuses that pair in a deployed environment and warns of it in dev (`outbox_broker_in_memory`). Set `outbox.publisher: inbox` in runway for a single process that delivers only to its own inbox.
- 9ae2cfa: Security fix: the inbox no longer runs a received event as the platform actor (STA-3981). An event whose stored actor fails the bound `ScopeOwnership` check used to be logged as `outbox.actor_downgraded` and run as `ActorKind.System` in the envelope's claimed scope, where `CallIsolation` gives it that scope's tenant and the policy allows every permission, so a forged or buggy envelope's listeners ran as the most privileged actor of the claimed tenant. `InboxService.receive` now throws `ActorMismatchError` (`actor_mismatch`, forbidden, never retried) before it claims the id, so no listener runs and nothing is recorded; it logs `outbox.inbox_actor_mismatch` by event id and type, counts `outbox.inbox.actor_mismatch` when a `Metrics` port is bound, and the transport dead-letters the delivery (the cross-app inbox answers 403). An envelope with no actor now runs as the no-grants `ActorKind.Anonymous` principal instead of the platform actor, so a listener that needs platform power on an event must get it from the producer's own job actor. The `outbox.actor_downgraded` log event is gone. A new `system-actor-fallback` check in `stackra validate` fails a platform actor made as a fallback in `packages/runtime/*` source unless `SYSTEM_ACTOR_ALLOWED` names the file with its reason. ADR 0495 carries the amendment. Binding the envelope's scope and actor to its verified producer is STA-3982.
- 59bd64d: Compose on one host is the first self-hosted target (loop 1 step 10, STA-3273).
  
  `stackra runway compose build|render|secrets|smoke|up|down` builds the app image and runs one environment of it on a
  Docker host. Each environment has its own folder, `.stackra/deploy/compose/<env>/`, and its own Compose project.
  
  - `build` makes the image from the build folder, `.stackra/build/app/`:
    - It runs a frozen `pnpm install` of the locked production packages, in a run with no Docker socket and as the
      invoking user. The package store stays in the container, never in the image.
    - It builds the engine image from a read-only copy and pushes it to a throwaway loopback registry, so no container
      holds the Docker socket. The engine is pinned by SHA-256, and its telemetry is off.
    - It builds the app image in several stages. The image runs as a non-root user and has a health check on
      `/healthz`.
  - `render` writes `compose.yaml`, with every image pinned, and `roles.sql`. An `--image` given here or to `up` stays
    pinned until the next build.
  - `secrets` writes `secrets.env` with mode 0600, from the operator's environment. It refuses a name Runway or the
    runtime uses itself.
  - `smoke` boots the image with no network. Without its variables the image must refuse to start; with throwaway
    placeholders it must answer `/healthz`.
  - `up` smokes the image, then starts the services in order:
    1. Postgres;
    2. a one-off that makes the least-privilege app and migration roles, with the passwords passed only through psql's
       environment;
    3. the event queue;
    4. a one-off migration, run as the migration role;
    5. `infra.app.replicas` app containers, published on 127.0.0.1, read-only and non-root.
  
    It refuses a Postgres major change on existing data, and records each run so an earlier image can be run again.
  
  - `down` stops one environment's project only, and removes only its volumes and images.
  - `render` refuses an app whose crons never start the in-process scheduler.
  
  The pure planners are exported from `@stackra/runway`: `composeDeployOf`, `databaseRolesSqlOf`, `runtimeConfigOf`,
  `secretsFileOf`, `composeSecretNamesOf` and the two Dockerfile writers.
  
  `@stackra/scheduler` exports `startInProcessScheduler`, the cron timer of an always-on self-hosted target. It starts
  only under `STACKRA_SCHEDULER=in-process`. Each minute it ticks `SchedulerService`, whose lock and fire records let
  one replica through. `TickOptions.crons` now also takes a list of keys, and gen's `cron.ts` starts the timer with the
  member's own keys, so two members in one image never push each other's crons. It is proven on Postgres by an
  integration test that uses the Postgres queue store, not yet on Compose with a gen-built app.
  
  `@stackra/queue` exports `startInProcessQueueWorker`: under `STACKRA_QUEUE_WORKER=in-process`, which the Compose file
  sets when the group has a database, it works each queue in every replica, so stored jobs run on a host with no worker
  deployment. Gen's `queues.ts` starts it. The node entries of `@stackra/queue` and `@stackra/locking` now export their
  migrations (`CreateJobsMigration`, `AddJobFairnessMigration`, `ContractQueueTenancyMigration`,
  `CreateLockTokensMigration`).
  
  `@stackra/gen/node` exports the experimental `experimentalExportBuildFolder`, which writes the build folder:
  
  - the runtime folder's engine app, without links;
  - a lockfile subset of the workspace's, covering every transitive production package, checked against every member's
    `package.json`, with the workspace's overrides and patches;
  - the build facts (`stackra-build.json`);
  - a migrator that keeps `stackra db migrate`'s `schema_migrations` bookkeeping and applies the packages' migrations
    with the app's own, each under its timeout header;
  - the local tarball packages of an app made from packed tarballs, with the lockfile pointing at the copies.
  
  A run of a real two-service app on Compose fixed the rest of the path: gen binds the outbox's ports, `SchedulerService`
  and its stores; a consumed event mirror may share its producer's wire name in one process; each member keeps its own
  broker topic under a shared name; the roles SQL makes the packages' system-access role for the migration role; and the
  migrator gives the app role the migration role's rights. `SchedulerService` takes its tick lock from
  `@stackra/locking`, so a service that declares `@stackra/scheduler` now declares `@stackra/locking` too: `stackra gen`
  names it when it is missing (`generated_dependency_missing`), and `stackra new` adds it to a tenancy service.
  
  Each service member now runs in its own process: `compose build` builds one image per member (the engine's
  `--services` selection), and the Compose file runs each as `app-<member>` with `STACKRA_HOSTED_SERVICES` (only that
  member boots: `@stackra/app` exports `isHostedService`, and `createApp` answers a placeholder for an unhosted member)
  and `STACKRA_QUEUE_NAMESPACE` (`@stackra/queue`'s Postgres driver keeps each member's queue names apart). The CronJob
  name helpers moved to `@stackra/support`, so `@stackra/scheduler` no longer brings gen into an image, and the build
  folder's lockfile leaves out unreached optional peers that are test or build tools (vitest, vite, type packages),
  keeps every other one (a lazily imported runtime driver), reports what it left out, and refuses when the runtime code
  imports one it would leave out.
  
  Members are named by member key everywhere Runway sets something per member; the engine service name (which a member
  may adopt) only selects its build and keys service discovery. The hosted list fails closed: gen writes the member keys
  each image bundles into its server entry (`createApp`'s `bundle`), each image bakes in its member, and `@stackra/app`'s
  `checkHostedServices` refuses to start on a name the image does not bundle, or on an unset list on a self-hosted image
  of several members. An app of several members always runs one image per member: `--image <member>=<image>,…`,
  `pin.json` and `deploys.jsonl` keep every member's image, and `up --rollback previous|<at>` brings all of them back
  together. The engine image is pulled by the digest its push left. `up` refuses Postgres below 16.
  
  The migration role no longer has `CREATEROLE` or `ADMIN` on the system-access role: the roles one-off makes that role
  (`NOLOGIN`, no password) and grants it with `SET` only, refuses any other holder, and gen's engine copy of each package
  migration needs nothing more. An integration test runs the roles file and the migrator on Postgres and checks every
  right. The migrator refuses an unrun file at or below the applied version and moves bare queued jobs into their
  member's namespace. `@stackra/queue` adds `queue.0004_add_namespaced_reservation`: a reservation or dead-letter claim
  with no queue named keeps to its namespace. `@stackra/scheduler`'s tick lock is per member
  (`STACKRA_SCHEDULER_NAMESPACE`). The in-process queue worker pauses when its work returns with no error.
  
  The export refuses two services that declare one route (members built together share a host app), finds a
  subscription's topic through its own file and import, and follows npm aliases. Gen no longer puts model factories in
  the server wiring, which kept a production image from starting.
  
  The runtime folder's `tsconfig.json` now maps the engine's `~encore/*` folder, so an image whose service reads its
  auth data can start.
- Updated dependencies [b28861a]
- Updated dependencies [23f9404]
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [6aa3de5]
- Updated dependencies [a758c17]
- Updated dependencies [0b28e1c]
- Updated dependencies [ef71f40]
- Updated dependencies [999fbe2]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [1ff0cb6]
- Updated dependencies [e8c0bf2]
- Updated dependencies [59bd64d]
- Updated dependencies [f30737a]
  - @stackra/actions@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/container@0.37.0
  - @stackra/database@0.37.0
  - @stackra/console@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/queue@0.37.0
  - @stackra/locking@0.37.0
  - @stackra/events@0.37.0
  - @stackra/versioning@0.37.0
  - @stackra/model@0.37.0
  - @stackra/errors@0.37.0

## 0.36.1

### Patch Changes

- @stackra/actions@0.36.1
  - @stackra/versioning@0.36.1
  - @stackra/database@0.36.1
  - @stackra/model@0.36.1
  - @stackra/console@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/errors@0.36.1
  - @stackra/events@0.36.1
  - @stackra/validation@0.36.1
  - @stackra/locking@0.36.1
  - @stackra/queue@0.36.1

## 0.36.0

### Patch Changes

- f895d14: On Cloudflare Workers, events now carry the verified producer of STA-1792, as on the engine target. `relayOutbox` takes
  the deployment identity as a second argument and connects the relay with it, so every envelope names its producer and
  the relay dead-letters an event its service does not publish. `consumeEventBatch` takes the queue's owning service as
  a third argument and hands each envelope to `InboxService.receiveFromTopic`, so a listener's `ctx.producer` is that
  service when the publishing relay's stamp agrees (before, it used `receive` and listeners never saw a producer). The
  event message schema keeps the envelope's `producer` stamp, which it used to strip. Gen's Workers entry writes both:
  `relayOutbox(container, { service, publishes })` with the member and its integration wire names, and
  `(batch, container) => consumeEventBatch(batch, container, "<owner>")` for each consumed event queue, with the
  service whose topic it is (`workerEventOwnersOf`). Both arguments are optional, so a hand-written entry keeps working;
  run `stackra gen` to rewrite a generated one.
- Updated dependencies [b9a59f8]
  - @stackra/config@0.36.0
  - @stackra/actions@0.36.0
  - @stackra/database@0.36.0
  - @stackra/errors@0.36.0
  - @stackra/locking@0.36.0
  - @stackra/queue@0.36.0
  - @stackra/versioning@0.36.0
  - @stackra/model@0.36.0
  - @stackra/console@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/events@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Minor Changes

- 5143aaf: A topic no longer proves who sent an event on its own, and an incomplete erasure now says so wherever completeness is read (STA-1792, STA-2629).
  
  Producer: `OutboxRelayService.connect` takes the wire names its service publishes (`{ service, publishes }`; the generated boot passes the built manifest's integration events, hosted packages' included) and dead-letters at once, unpublished, an event message of any other wire name (code `event_not_published`, log `outbox.message_foreign`). A consumer imports another service's event class to listen to it, and its topics for its subscriptions, so without this it could send that service's event on that service's topic. The new `InboxService.receiveFromTopic(envelope, owner)` takes the topic's owner as the verified producer only when the relay's stamp names the same service, and otherwise delivers with no producer; generated Encore subscriptions call it instead of `receive`. Regenerate each service (`stackra gen`) so its boot passes `publishes` and its subscriptions call `receiveFromTopic`.
  
  Erasure: `SubjectErased` gains an optional `unredacted` count (`privacy.subject.erased.v1`, additive), and the erasure saga lists the held outbox messages it could not redact as a `kept` entry (`outbox.message`, reason `unredacted`) on its receipt, on `SubjectErased` and on the `ServiceAcked` a cross-service erasure waits on, so the waiting service's `AllServicesAcked.kept` shows them; it also logs `privacy.erasure_unredacted` (the erasure id and the count only). `KeptRecords.reason` and `KeptRecords$` accept `unredacted`. `EraseSubjectWorkflow` takes the `Container` as an optional fourth constructor argument (generated wiring passes it; a saga built by hand with the three 0.34 arguments still compiles and records the count, without the log line).
- 5143aaf: An erasure that cannot reach a held outbox message no longer reads as complete, and personal data is kept out of messages no erasure could reach (STA-2629). `OutboxDriver.rewrite` now resolves whether it changed the row (the Postgres driver answers `false` when row security hides a platform message from the subject's tenant), and `redactSubjectMessages` resolves a `SubjectRedaction` (`{ rewritten, unrewritable }`) instead of a bare count. The erasure saga reports the messages it found but could not rewrite as the receipt's new `unredacted` count (`EraseSubjectOutput.unredacted`), and still reads a run stored before this change. The outbox's message insert refuses an event whose class declares a `@Classified` field when the transaction has no tenant (`PlatformPersonalEventError`, code `platform_personal_event`), before writing anything.
  
  Breaking for anyone implementing `OutboxDriver` (only the shipped memory and Postgres drivers do): `rewrite` resolves a boolean. Breaking for a direct caller of `redactSubjectMessages`: it resolves `{ rewritten, unrewritable }`.
- 5143aaf: A listener now learns which service published an event from what the transport verified, never from the event (STA-1792, ADR 0509 decision 7, ADR 0511 decision 11). `ListenerContext.producer` is set only by `EventBus.deliver`'s new third argument; a `producer` key in the metadata is dropped and a dispatched event has none. The outbox relay stamps `EventEnvelope.producer` from the deployment identity the generated boot passes (`relay.connect(container, { service: "<member>" })`), never from the stored message. `InboxService.receive(envelope, producer?)` takes the verified producer from its caller: each generated Encore subscription passes its topic's owning service, `RelayInboxService` the verified cross-app signer, and the in-process publisher its own relay's stamp. A cross-app delivery still never sends `producer`. In tests, `deliverRemoteEvent(Type, fields, meta, producer)` delivers as that service.
  
  Breaking for `@stackra/actions`: the interim `ApprovalGrantOrigin` port is removed. `ApprovalExecutorListener` acts only on a delivery whose `ctx.producer` is the service named by the new `ApprovalsConfig.storeService` (key `actions.approvals`, set in runway); left empty, it acts on none. A service that bound an `ApprovalGrantOrigin` driver drops it and sets `actions.approvals.storeService` to the approval store's member.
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

- 2738f35: The fault-injection tier of ADR 0182 decision 4 (STA-2841). `@stackra/testing` adds `injectFaults(target, rules)`, which wraps a driver, provider client or fake so the calls the rules name fail before the target acts or after it acted with the answer lost, records every call and can `heal()`; `postgresFault(options)`, the SQL of a row trigger that fails the chosen writes of one table for an integration test; and `InjectedFaultError`, with the types `FaultRule`, `FaultCall`, `FaultTiming`, `FaultInjection`, `PostgresFault`, `PostgresFaultOptions` and `PostgresWrite`. The queue, outbox and payments packages gain `.fault.test.ts` and `.fault.int.test.ts` suites over their at-least-once paths.
  
  Fix in `@stackra/queue`: a store that failed to remove a finished job (or to release a throttled one) was counted as the job's own failure, so the worker retried, dead-lettered and ran the `onDeadLetter` compensation for work that had succeeded. The failure now fails the drain (or the delivery) and the job runs again once its lease lapses, replaying its result under the same Idempotency-Key.
  
  Fix in `@stackra/outbox`: the relay counted a store that failed to delete a delivered message as a failed delivery, so after its last attempt it dead-lettered a message that had been delivered. The failure now fails the tick, no attempt is counted, and the message is delivered again on a later tick (the inbox deduplicates an event by id). A failed cross-app fan-out still counts as a failed delivery.
- bc454f8: The load tier of ADR 0182 (decisions 1 and 4). A `<subject>.load.test.ts` in a package or service serves its subject in
  its own process and drives it with k6, then checks what the subject did with the load and keeps the numbers.
  
  - `@stackra/testing/node` (new entry): `serveLoadTarget` (a loopback HTTP target whose `POST /scenarios/<name>` runs one
    unit of a scenario and times it server-side), `runK6` (one `k6 run` of a built-in script, answering the summary and the
    crossed thresholds), `soakLoad` (an arrival-rate load that `STACKRA_LOAD_RATE` and `STACKRA_LOAD_DURATION` stretch
    into a soak), `k6Binary` (`STACKRA_K6`, else `k6` on `PATH`; a load test skips without one), `writeLoadReport`
    (`<STACKRA_LOAD_REPORT_DIR>/<name>.json`) and the latency helpers.
  - `@stackra/vitest-config/load` (new entry): `loadTier`, which narrows a member's config to the `.load.test.ts` files,
    one file and one test at a time, no retry, a two-hour timeout.
  - `@stackra/gen` writes `.stackra/vitest.load.config.ts` for a member with a `.load.test.ts`.
  - `@stackra/cli`: `stackra test --tier load` runs it in a member; at the workspace root it runs `turbo run test:load --concurrency=1`, so two members' soaks never share the box.
  - `@stackra/actions`, `@stackra/queue` and `@stackra/outbox` gain a `test:load` script and their first soaks: the action
    pipeline, the queue (four workers on Postgres) and the outbox relay (two relays on one lock, on Postgres), each
    checking every unit of work ran exactly once inside its ceilings, plus a backlog-drain test for the queue and the
    relay that measures their ceiling.
  
  The weekly `load.yml` workflow runs the tier with a ten-minute soak per file and uploads the reports; the capacity
  runbook records the measured numbers.
- 8e0fd54: Close four gaps a Workers service hit at run time (ADR 0542, STA-3397).
  
  `@stackra/gen`: the Workers wiring keeps a `./server` driver that declares `runtimes: ["node", "worker"]`, as it keeps
  such a `./node` one (ADR 0542 decision 5, amendment of 2026-12-07). Without it a service on Workers had no
  `JsonWebKeys` source, so every bearer token failed, and the edge header guard had no signing keys or nonce store.
  
  `@stackra/app`: the `oidc` and `memory` `JsonWebKeys` drivers, the `env`, `secrets` and `memory` `EdgeSigningKeys`
  drivers, the `cache` and `memory` `EdgeNonceStore` drivers and the `service` `ClientSession` driver declare that they
  run on Workers. After every Worker invocation the runtime also flushes the bound `Logger`, so log lines sent through
  the OTLP log reporter leave with the invocation's spans and error reports.
  
  `@stackra/logger`: the channel `Logger` driver has `flush()`, which hands on to a `LogReporter` that buffers (the OTLP
  one) and resolves at once for one that does not. It never rejects.
  
  `@stackra/iam`: the `postgres` `PolicySnapshotStore` declares that it runs on Workers, so a service there reads its
  policy snapshots through Hyperdrive instead of an empty in-memory store that refused every permissioned call.
  
  `@stackra/container`: the `DriverOptions.runtimes` documentation names `./server` beside `./node`.
  
  Every committed `stackra.manifest.json` now carries `runtimes: ["node", "worker"]` for each driver that declares it
  (@stackra/actions, @stackra/app, @stackra/database, @stackra/iam, @stackra/locking, @stackra/outbox,
  @stackra/scheduler, @stackra/scope, @stackra/tenancy, @stackra/workflow). Gen reads a dependency's runtimes from its
  manifest, so before this a generated Workers wiring kept none of the Postgres drivers the pipeline needs and fell back
  to the in-memory ones or left the port unbound.
- 8e0fd54: Run jobs and integration events on Cloudflare Queues for a Workers service (ADR 0542, STA-3397). `@stackra/queue/worker`
  fills the `cloudflare_queues` broker publisher (the producer binding named by `queue.broker.cloudflareQueues`, a message
  cap and Queues' delay) and the `cloudflare_queues` queue driver (job rows, dead letters and batches stay in Postgres; the
  message is a wake-up for its row and never carries the job's input; a delivery claims its row once, a job not due is retried for the time left, a settled one is acknowledged with the new
  `JobSettledError`, and a job due past Queues' 12-hour cap hops), `consumeJobBatch` (the same job runner the engine's
  `QueueWorkerService` now calls, `runClaimedJob`) and `publishDueJobs`, the minute sweep of overdue jobs. `queue.cloudflareQueues`
  adds `commitGrace`, `sweepAfter` and `sweepLimit` with defaults, `BrokerMessage` takes an optional `delaySeconds` hint, and
  `runBrokerPublisherConformance` is filled and passed by the memory, generated-topic, Valkey and Cloudflare Queues
  publishers. `@stackra/outbox/worker` fills `consumeEventBatch` (the inbox dedupes redeliveries) and `relayOutbox` (relay
  passes until one handles nothing, within a Cron Trigger's limits), and its Postgres outbox, delivery, change feed, inbox, device sequence, offline cap and replica log drivers
  declare `runtimes: ["node", "worker"]`. gen fills `workerQueuesOf`: one consumed queue per job queue and one per
  integration topic the service publishes or subscribes, named as the engine names the topic, with the same binding rule
  the runtime reads. The engine target behaves as before.
- Updated dependencies [a9ec0c3]
- Updated dependencies [16e6993]
- Updated dependencies [030d798]
- Updated dependencies [a1f251b]
- Updated dependencies [9648943]
- Updated dependencies [f697ee7]
- Updated dependencies [18a1acf]
- Updated dependencies [9648943]
- Updated dependencies [2738f35]
- Updated dependencies [c2c1b23]
- Updated dependencies [bc454f8]
- Updated dependencies [31613c2]
- Updated dependencies [5143aaf]
- Updated dependencies [5143aaf]
- Updated dependencies [b2e95b4]
- Updated dependencies [4f170a1]
- Updated dependencies [06dfe27]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [a7de8d2]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/actions@0.35.0
  - @stackra/console@0.35.0
  - @stackra/config@0.35.0
  - @stackra/database@0.35.0
  - @stackra/locking@0.35.0
  - @stackra/queue@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/events@0.35.0
  - @stackra/model@0.35.0
  - @stackra/container@0.35.0
  - @stackra/errors@0.35.0
  - @stackra/versioning@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

- 4d1952d: Background jobs now send the heartbeats `@stackra/infra-observability` declares for them (ADR 0184 decision 4), so a
  dead scheduler, relay or worker opens an incident instead of going unnoticed.
  
  `@stackra/queue` adds `HeartbeatService` (`beat(job)`, and `during(job, work)` to keep beating while long work runs), its configuration `HeartbeatConfig` (key `queue.heartbeat`:
  the `STACKRA_HEARTBEAT_URLS` secret, a JSON object of job name to `https://` URL, plus `minInterval` and `timeout`) and
  `heartbeatName`. The queue worker beats `queue-<queue>` on each loop pass that reached its store and every
  `minInterval` while a job runs; the outbox relays beat `outbox-relay` and `cross-app-relay` after each poll they held
  the lock for and completed (a replica that found the lock held does not beat, so a stuck holder pages); the scheduler beats each cron's CronJob id once its runs
  are pushed (by `tick` or `fire`) and `scheduler-schedules` after a tick with no failed push. With no secret set nothing
  is sent. A beat never throws, is abandoned after `timeout` (3 s) with its retries (a network error, 408 or 5xx is tried
  again twice within it), is sent at most once per `minInterval` (10 s) per job and, after a failure, not again for the
  retry gap (2 s); a failure is logged as `queue.heartbeat_failed` with the job name only, never the URL, at most once per
  `minInterval` per job.
  
  To turn heartbeats on, copy the stack output `heartbeats.<environment>.<service>` into the service's
  `STACKRA_HEARTBEAT_URLS` secret in sops.

### Patch Changes

- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- Updated dependencies [4d1952d]
- Updated dependencies [422f765]
- Updated dependencies [5ef9f71]
- Updated dependencies [5ef9f71]
- Updated dependencies [6c6f275]
- Updated dependencies [b30777a]
- Updated dependencies [bea5ceb]
- Updated dependencies [14b5c87]
- Updated dependencies [1b022c7]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [72b14d3]
- Updated dependencies [fa7235b]
- Updated dependencies [8a465a8]
- Updated dependencies [9704a3b]
- Updated dependencies [e4c3068]
- Updated dependencies [5d0e7b5]
- Updated dependencies [7b5bc58]
- Updated dependencies [3c789d1]
- Updated dependencies [8ca387c]
- Updated dependencies [a47d56a]
- Updated dependencies [3b2742a]
- Updated dependencies [8ca387c]
- Updated dependencies [fd33bf4]
- Updated dependencies [601c9a3]
  - @stackra/queue@0.34.0
  - @stackra/config@0.34.0
  - @stackra/console@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/database@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/actions@0.34.0
  - @stackra/model@0.34.0
  - @stackra/errors@0.34.0
  - @stackra/container@0.34.0
  - @stackra/events@0.34.0
  - @stackra/locking@0.34.0
  - @stackra/versioning@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [e885a38]
- Updated dependencies [bf2c6ea]
- Updated dependencies [e885a38]
  - @stackra/database@0.33.1
  - @stackra/contracts@0.33.1
  - @stackra/locking@0.33.1
  - @stackra/queue@0.33.1
  - @stackra/actions@0.33.1
  - @stackra/versioning@0.33.1
  - @stackra/model@0.33.1
  - @stackra/console@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/errors@0.33.1
  - @stackra/events@0.33.1
  - @stackra/validation@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [54aa1e7]
- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [ad4e5bf]
- Updated dependencies [246594d]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/actions@0.33.0
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/queue@0.33.0
  - @stackra/model@0.33.0
  - @stackra/database@0.33.0
  - @stackra/errors@0.33.0
  - @stackra/locking@0.33.0
  - @stackra/versioning@0.33.0
  - @stackra/console@0.33.0
  - @stackra/container@0.33.0
  - @stackra/events@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
  - @stackra/config@0.32.0
  - @stackra/actions@0.32.0
  - @stackra/database@0.32.0
  - @stackra/errors@0.32.0
  - @stackra/locking@0.32.0
  - @stackra/queue@0.32.0
  - @stackra/versioning@0.32.0
  - @stackra/model@0.32.0
  - @stackra/console@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/events@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [298af71]
- Updated dependencies [6473cf1]
  - @stackra/actions@0.31.0
  - @stackra/database@0.31.0
  - @stackra/queue@0.31.0
  - @stackra/locking@0.31.0
  - @stackra/versioning@0.31.0
  - @stackra/model@0.31.0
  - @stackra/console@0.31.0
  - @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/errors@0.31.0
  - @stackra/events@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Patch Changes

- 98a8940: Migration `outbox.0007_revoke_secure_change_partition` revokes `outbox.secure_change_partition(text)` from `PUBLIC`
  (defence in depth: it has invoker rights, and its owner, the migrating role, still runs it on each new partition).
- 82dccb3: One shared owner-isolation helper. `@stackra/actions` now exports `inRowOwner(isolation, actorId, ownerId, id, work,
  missing?)`, `boundIsolation(resolver)`, `ClaimNotLoadedError` (`claim_not_loaded`) and `RowIsolationMissingError`
  (`row_isolation_missing`) from its `.` entry, so the tenancy families no longer each keep a copy. Every caller keeps
  its own system actor id (`sys_outbox_relay`, `sys_queue_worker`, `sys_scheduler`, `sys_workflow_runner`,
  `sys_privacy_holds`), the same refusals and the same rule: an owned row with no isolation bound is refused, never
  skipped. Queue and scheduler keep their prefixed refusals and codes (`job_row_isolation_missing`,
  `schedule_row_isolation_missing`, and their claim-not-loaded ones) and pass them to `inRowOwner`.
  
  `@stackra/outbox` still re-exports `boundIsolation`, `ClaimNotLoadedError` and `RowIsolationMissingError` from its `.`
  entry for this release only; the re-exports go away in the next minor, so import them from `@stackra/actions`. The two
  refusals now appear under `@stackra/actions` in the manifests, with the same codes. `@stackra/workflow` no longer
  depends on `@stackra/outbox`; `@stackra/data-transfer` now depends on `@stackra/actions`.
- Updated dependencies [418e195]
- Updated dependencies [6005425]
- Updated dependencies [0394e56]
- Updated dependencies [96b5241]
- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [0394e56]
- Updated dependencies [d8d78f0]
- Updated dependencies [7b5a381]
- Updated dependencies [0394e56]
- Updated dependencies [8c17109]
- Updated dependencies [8c17109]
- Updated dependencies [82dccb3]
- Updated dependencies [f6a087c]
- Updated dependencies [98a8940]
- Updated dependencies [ef49e63]
- Updated dependencies [a3a3190]
- Updated dependencies [15dba8d]
  - @stackra/actions@0.30.0
  - @stackra/contracts@0.30.0
  - @stackra/database@0.30.0
  - @stackra/errors@0.30.0
  - @stackra/queue@0.30.0
  - @stackra/container@0.30.0
  - @stackra/versioning@0.30.0
  - @stackra/model@0.30.0
  - @stackra/console@0.30.0
  - @stackra/config@0.30.0
  - @stackra/events@0.30.0
  - @stackra/validation@0.30.0
  - @stackra/locking@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [3361957]
- Updated dependencies [b4b6422]
- Updated dependencies [09b2c41]
- Updated dependencies [11a19a7]
- Updated dependencies [45afd22]
  - @stackra/actions@0.29.0
  - @stackra/container@0.29.0
  - @stackra/database@0.29.0
  - @stackra/queue@0.29.0
  - @stackra/versioning@0.29.0
  - @stackra/model@0.29.0
  - @stackra/console@0.29.0
  - @stackra/config@0.29.0
  - @stackra/errors@0.29.0
  - @stackra/events@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/locking@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- Updated dependencies [2b6f88c]
  - @stackra/actions@0.28.0
  - @stackra/database@0.28.0
  - @stackra/queue@0.28.0
  - @stackra/locking@0.28.0
  - @stackra/versioning@0.28.0
  - @stackra/model@0.28.0
  - @stackra/console@0.28.0
  - @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/errors@0.28.0
  - @stackra/events@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Minor Changes

- 8a70552: The outbox tables are tenant-owned in the platform form (migration `outbox.0006_contract_outbox_tenancy`):
  `messages`, `deliveries`, `changes` (every partition, the default included), `replica_changes`,
  `device_sequences` and `offline_cap_uses` get a nullable `tenant_id`, filled from `app.tenant_id` by default (a
  NULL row is the platform's), forced row-level security and the platform policies. Cross-owner readers claim through
  system functions that return ids, owners and order or lease columns only, and load or change each row in its owner.
  
  Upgrade: drain the relay before you migrate. The migration backfills a row at a tenant node (`nlevel(scope_path) =
  3`) from its scope and keeps a row with no scope, at the root or at a product node, as a platform row. It refuses,
  changing nothing, while a message, delivery, change, replica change or device sequence sits below a tenant node,
  naming each count and the remedy: deliver or dead-letter pending messages and deliveries and delete those dead
  letters; let every change consumer pass such changes and delete them (or wait for retention); delete such replica
  changes (their devices fill again); settle and delete such device sequences. Existing `offline_cap_uses` rows have no
  scope and become platform rows.
  
  Platform messages and changes (written with no tenant) carry no personal data: no tenant's erasure can rewrite them.
  
  Breaking port changes, for a custom driver:
  
  - `OutboxDriver`: `due` is `claim` (returns `OutboxClaim`: id, `ownerId`, due time) plus `load(id)`; `pruneDead` is
    `claimDead`, each claim then deleted with `remove` in its owner.
  - `ChangeFeed`: `read` is `claim` (returns `ChangeClaim`: position, `ownerId`) plus `load(positions)`; `maintain` no
    longer deletes the default partition's expired rows: `expired` claims them and `remove` deletes them per owner
    (`maintainChangeLog` does both).
  - `DeliveryDriver`: `lease` and `list` return `DeliveryClaim` (id, `ownerId`, subscriber, state), `list` also takes
    an `id`, and `load(id)` returns the delivery.
  
  New in `@stackra/outbox`: `loadChanges`, `maintainChangeLog`, `boundIsolation`, `ClaimNotLoadedError` (a claimed row
  that does not load in its owner) and `RowIsolationMissingError` (an owned row with no `CallIsolation` bound). Both
  fail the work: a claimed row is never skipped. `pruneOutbox` takes the isolation as its last argument.
  
  `@stackra/data-maintenance`: `PruneOutboxAction` and `MaintainChangeLogAction` inject the `Container` and read the
  `CallIsolation` from it optionally. `@stackra/data-transfer`: `WarehouseChangeSink` takes the `Container` as its fourth
  argument and loads each owner's changes in its owner. An app without tenancy still boots; its platform rows run as
  before.

### Patch Changes

- Updated dependencies [4a4d817]
  - @stackra/database@0.27.0
  - @stackra/locking@0.27.0
  - @stackra/queue@0.27.0
  - @stackra/actions@0.27.0
  - @stackra/versioning@0.27.0
  - @stackra/model@0.27.0
  - @stackra/console@0.27.0
  - @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/errors@0.27.0
  - @stackra/events@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- Updated dependencies [93e358e]
- Updated dependencies [9cee75d]
- Updated dependencies [a9f21b6]
  - @stackra/database@0.26.0
  - @stackra/actions@0.26.0
  - @stackra/locking@0.26.0
  - @stackra/queue@0.26.0
  - @stackra/versioning@0.26.0
  - @stackra/model@0.26.0
  - @stackra/console@0.26.0
  - @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/errors@0.26.0
  - @stackra/events@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- Updated dependencies [1d7bbc1]
- Updated dependencies [dc9da69]
- Updated dependencies [8f8ddcf]
- Updated dependencies [3942ab1]
  - @stackra/database@0.25.0
  - @stackra/locking@0.25.0
  - @stackra/queue@0.25.0
  - @stackra/actions@0.25.0
  - @stackra/versioning@0.25.0
  - @stackra/model@0.25.0
  - @stackra/console@0.25.0
  - @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/errors@0.25.0
  - @stackra/events@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- Updated dependencies [35959f6]
- Updated dependencies [f86dec4]
- Updated dependencies [2df7162]
  - @stackra/actions@0.24.0
  - @stackra/database@0.24.0
  - @stackra/queue@0.24.0
  - @stackra/locking@0.24.0
  - @stackra/versioning@0.24.0
  - @stackra/model@0.24.0
  - @stackra/console@0.24.0
  - @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/errors@0.24.0
  - @stackra/events@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies [12f4836]
- Updated dependencies [82238da]
- Updated dependencies [6edeee4]
- Updated dependencies [a2c8821]
- Updated dependencies [a42a80c]
  - @stackra/database@0.23.0
  - @stackra/actions@0.23.0
  - @stackra/locking@0.23.0
  - @stackra/queue@0.23.0
  - @stackra/versioning@0.23.0
  - @stackra/model@0.23.0
  - @stackra/console@0.23.0
  - @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/errors@0.23.0
  - @stackra/events@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- Updated dependencies [b394912]
- Updated dependencies [786848c]
- Updated dependencies [acbee14]
  - @stackra/database@0.22.0
  - @stackra/actions@0.22.0
  - @stackra/events@0.22.0
  - @stackra/locking@0.22.0
  - @stackra/queue@0.22.0
  - @stackra/versioning@0.22.0
  - @stackra/model@0.22.0
  - @stackra/console@0.22.0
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
  - @stackra/model@0.21.0
  - @stackra/database@0.21.0
  - @stackra/actions@0.21.0
  - @stackra/versioning@0.21.0
  - @stackra/console@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0
  - @stackra/errors@0.21.0
  - @stackra/events@0.21.0
  - @stackra/locking@0.21.0
  - @stackra/queue@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [667a3b5]
- Updated dependencies [80d121b]
- Updated dependencies [a7b7e58]
- Updated dependencies [19a9222]
- Updated dependencies [667a3b5]
  - @stackra/actions@0.20.0
  - @stackra/database@0.20.0
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/queue@0.20.0
  - @stackra/locking@0.20.0
  - @stackra/versioning@0.20.0
  - @stackra/model@0.20.0
  - @stackra/console@0.20.0
  - @stackra/config@0.20.0
  - @stackra/errors@0.20.0
  - @stackra/events@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [58a8fa5]
- Updated dependencies [b59aa22]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
- Updated dependencies [12f25aa]
- Updated dependencies [e5f5432]
- Updated dependencies [40fda23]
- Updated dependencies [0da5f7a]
- Updated dependencies [0921f1f]
- Updated dependencies [dd9427a]
- Updated dependencies [4a23af8]
- Updated dependencies [fc845f4]
- Updated dependencies [0e0de4f]
- Updated dependencies [0e0de4f]
- Updated dependencies [d2b3d22]
  - @stackra/contracts@0.19.0
  - @stackra/actions@0.19.0
  - @stackra/queue@0.19.0
  - @stackra/database@0.19.0
  - @stackra/config@0.19.0
  - @stackra/versioning@0.19.0
  - @stackra/model@0.19.0
  - @stackra/console@0.19.0
  - @stackra/container@0.19.0
  - @stackra/errors@0.19.0
  - @stackra/events@0.19.0
  - @stackra/validation@0.19.0
  - @stackra/locking@0.19.0

## 0.18.1

### Patch Changes

- @stackra/actions@0.18.1
  - @stackra/versioning@0.18.1
  - @stackra/database@0.18.1
  - @stackra/model@0.18.1
  - @stackra/console@0.18.1
  - @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/errors@0.18.1
  - @stackra/events@0.18.1
  - @stackra/validation@0.18.1
  - @stackra/locking@0.18.1
  - @stackra/queue@0.18.1

## 0.18.0

### Patch Changes

- @stackra/actions@0.18.0
  - @stackra/versioning@0.18.0
  - @stackra/database@0.18.0
  - @stackra/model@0.18.0
  - @stackra/console@0.18.0
  - @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/errors@0.18.0
  - @stackra/events@0.18.0
  - @stackra/validation@0.18.0
  - @stackra/locking@0.18.0
  - @stackra/queue@0.18.0

## 0.17.2

### Patch Changes

- @stackra/actions@0.17.2
  - @stackra/versioning@0.17.2
  - @stackra/database@0.17.2
  - @stackra/model@0.17.2
  - @stackra/console@0.17.2
  - @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/errors@0.17.2
  - @stackra/events@0.17.2
  - @stackra/validation@0.17.2
  - @stackra/locking@0.17.2
  - @stackra/queue@0.17.2

## 0.17.1

### Patch Changes

- @stackra/actions@0.17.1
  - @stackra/versioning@0.17.1
  - @stackra/database@0.17.1
  - @stackra/model@0.17.1
  - @stackra/console@0.17.1
  - @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/errors@0.17.1
  - @stackra/events@0.17.1
  - @stackra/validation@0.17.1
  - @stackra/locking@0.17.1
  - @stackra/queue@0.17.1

## 0.17.0

### Patch Changes

- @stackra/actions@0.17.0
  - @stackra/versioning@0.17.0
  - @stackra/database@0.17.0
  - @stackra/model@0.17.0
  - @stackra/console@0.17.0
  - @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/errors@0.17.0
  - @stackra/events@0.17.0
  - @stackra/validation@0.17.0
  - @stackra/locking@0.17.0
  - @stackra/queue@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/actions@0.16.0
  - @stackra/versioning@0.16.0
  - @stackra/database@0.16.0
  - @stackra/model@0.16.0
  - @stackra/console@0.16.0
  - @stackra/config@0.16.0
  - @stackra/errors@0.16.0
  - @stackra/events@0.16.0
  - @stackra/locking@0.16.0
  - @stackra/queue@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Minor Changes

- 0b0cf51: Cross-app event relay (STA-1910, ADR 0511 decisions 11 to 19). After the outbox relay publishes an event in its own
  app, a bound `CrossAppFanOut` writes one `outbox.deliveries` row (migration `outbox.0005_create_deliveries`) per
  subscriber in another app whose events include each published version; `CrossAppRelayService` sends them under its own
  lock, leased and sent outside it, as Ed25519-signed `POST /events/inbox` requests (Standard Webhooks headers, `v1a,<key id>,<signature>`), fair per
  subscriber, with the outbox's backoff and dead letters. On the consumer, `RelayInboxService` verifies the signature
  with `ContractInboxVerifierDriver` before parsing, sets `producer` from the verified sender and hands the envelope to
  `InboxService`, answering 204, 401, 403 (an event the verified producer does not publish) or 422. New ports `DeliveryDriver`, `SubscriberSource`, `EventSigner` and
  `InboxVerifier` with memory, Postgres, config, Ed25519 and contract drivers, and the operator commands
  `outbox:relay-deliveries` and `outbox:relay-replay`. A service with no relay configuration behaves as before.

### Patch Changes

- @stackra/actions@0.15.0
  - @stackra/versioning@0.15.0
  - @stackra/database@0.15.0
  - @stackra/model@0.15.0
  - @stackra/console@0.15.0
  - @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/errors@0.15.0
  - @stackra/events@0.15.0
  - @stackra/validation@0.15.0
  - @stackra/locking@0.15.0
  - @stackra/queue@0.15.0

## 0.14.4

### Patch Changes

- @stackra/actions@0.14.4
  - @stackra/versioning@0.14.4
  - @stackra/database@0.14.4
  - @stackra/model@0.14.4
  - @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/errors@0.14.4
  - @stackra/events@0.14.4
  - @stackra/validation@0.14.4
  - @stackra/locking@0.14.4
  - @stackra/queue@0.14.4

## 0.14.3

### Patch Changes

- @stackra/actions@0.14.3
  - @stackra/versioning@0.14.3
  - @stackra/database@0.14.3
  - @stackra/model@0.14.3
  - @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/errors@0.14.3
  - @stackra/events@0.14.3
  - @stackra/validation@0.14.3
  - @stackra/locking@0.14.3
  - @stackra/queue@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/actions@0.14.2
  - @stackra/versioning@0.14.2
  - @stackra/database@0.14.2
  - @stackra/model@0.14.2
  - @stackra/config@0.14.2
  - @stackra/errors@0.14.2
  - @stackra/events@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/locking@0.14.2
  - @stackra/queue@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/actions@0.14.1
  - @stackra/versioning@0.14.1
  - @stackra/database@0.14.1
  - @stackra/model@0.14.1
  - @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/errors@0.14.1
  - @stackra/events@0.14.1
  - @stackra/validation@0.14.1
  - @stackra/locking@0.14.1
  - @stackra/queue@0.14.1

## 0.14.0

### Patch Changes

- @stackra/actions@0.14.0
  - @stackra/versioning@0.14.0
  - @stackra/database@0.14.0
  - @stackra/model@0.14.0
  - @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/errors@0.14.0
  - @stackra/events@0.14.0
  - @stackra/validation@0.14.0
  - @stackra/locking@0.14.0
  - @stackra/queue@0.14.0

## 0.13.0

### Patch Changes

- @stackra/actions@0.13.0
  - @stackra/versioning@0.13.0
  - @stackra/database@0.13.0
  - @stackra/model@0.13.0
  - @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/errors@0.13.0
  - @stackra/events@0.13.0
  - @stackra/validation@0.13.0
  - @stackra/locking@0.13.0
  - @stackra/queue@0.13.0

## 0.12.0

### Patch Changes

- @stackra/actions@0.12.0
  - @stackra/versioning@0.12.0
  - @stackra/database@0.12.0
  - @stackra/model@0.12.0
  - @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/errors@0.12.0
  - @stackra/events@0.12.0
  - @stackra/validation@0.12.0
  - @stackra/locking@0.12.0
  - @stackra/queue@0.12.0

## 0.11.1

### Patch Changes

- @stackra/actions@0.11.1
  - @stackra/versioning@0.11.1
  - @stackra/database@0.11.1
  - @stackra/model@0.11.1
  - @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/errors@0.11.1
  - @stackra/events@0.11.1
  - @stackra/validation@0.11.1
  - @stackra/locking@0.11.1
  - @stackra/queue@0.11.1

## 0.11.0

### Patch Changes

- @stackra/actions@0.11.0
  - @stackra/versioning@0.11.0
  - @stackra/database@0.11.0
  - @stackra/model@0.11.0
  - @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/errors@0.11.0
  - @stackra/events@0.11.0
  - @stackra/validation@0.11.0
  - @stackra/locking@0.11.0
  - @stackra/queue@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
- Updated dependencies [aea9b1d]
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/database@0.10.0
  - @stackra/actions@0.10.0
  - @stackra/errors@0.10.0
  - @stackra/locking@0.10.0
  - @stackra/queue@0.10.0
  - @stackra/versioning@0.10.0
  - @stackra/model@0.10.0
  - @stackra/container@0.10.0
  - @stackra/events@0.10.0
  - @stackra/validation@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [e80a99b]
- Updated dependencies [2e43c48]
- Updated dependencies [b174a17]
- Updated dependencies [f9c825d]
  - @stackra/validation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/model@0.9.0
  - @stackra/container@0.9.0
  - @stackra/database@0.9.0
  - @stackra/queue@0.9.0
  - @stackra/actions@0.9.0
  - @stackra/versioning@0.9.0
  - @stackra/config@0.9.0
  - @stackra/errors@0.9.0
  - @stackra/events@0.9.0
  - @stackra/locking@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [928dcc0]
- Updated dependencies [7dd35b3]
  - @stackra/database@0.8.0
  - @stackra/container@0.8.0
  - @stackra/locking@0.8.0
  - @stackra/queue@0.8.0
  - @stackra/actions@0.8.0
  - @stackra/versioning@0.8.0
  - @stackra/model@0.8.0
  - @stackra/config@0.8.0
  - @stackra/errors@0.8.0
  - @stackra/events@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/actions@0.7.1
  - @stackra/versioning@0.7.1
  - @stackra/database@0.7.1
  - @stackra/model@0.7.1
  - @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/errors@0.7.1
  - @stackra/events@0.7.1
  - @stackra/validation@0.7.1
  - @stackra/locking@0.7.1
  - @stackra/queue@0.7.1

## 0.7.0

### Patch Changes

- @stackra/actions@0.7.0
  - @stackra/versioning@0.7.0
  - @stackra/database@0.7.0
  - @stackra/model@0.7.0
  - @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/errors@0.7.0
  - @stackra/events@0.7.0
  - @stackra/validation@0.7.0
  - @stackra/locking@0.7.0
  - @stackra/queue@0.7.0

## 0.6.1

### Patch Changes

- @stackra/actions@0.6.1
  - @stackra/versioning@0.6.1
  - @stackra/database@0.6.1
  - @stackra/model@0.6.1
  - @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/errors@0.6.1
  - @stackra/events@0.6.1
  - @stackra/validation@0.6.1
  - @stackra/locking@0.6.1
  - @stackra/queue@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [fb29d41]
  - @stackra/database@0.6.0
  - @stackra/queue@0.6.0
  - @stackra/locking@0.6.0
  - @stackra/actions@0.6.0
  - @stackra/versioning@0.6.0
  - @stackra/model@0.6.0
  - @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/errors@0.6.0
  - @stackra/events@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- Updated dependencies [4fa949b]
  - @stackra/database@0.5.1
  - @stackra/locking@0.5.1
  - @stackra/queue@0.5.1
  - @stackra/actions@0.5.1
  - @stackra/versioning@0.5.1
  - @stackra/model@0.5.1
  - @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/errors@0.5.1
  - @stackra/events@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- @stackra/actions@0.5.0
  - @stackra/versioning@0.5.0
  - @stackra/database@0.5.0
  - @stackra/model@0.5.0
  - @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/errors@0.5.0
  - @stackra/events@0.5.0
  - @stackra/validation@0.5.0
  - @stackra/locking@0.5.0
  - @stackra/queue@0.5.0

## 0.4.0

### Patch Changes

- 5fc0db7: Listeners are audited like actions. With a bound `ListenerAuditTrail` (`@stackra/events/contracts`), every listener delivery that ended writes one entry: the system actor `sys_listener` that handled it, the event's id as correlation, the event's actor as `causedBy`, and what the listener added with the new `ctx.audit(fields)` (never a classified value), inside the delivery's transaction. `@stackra/actions` ships `OutboxListenerAuditTrailDriver`, which writes it as the same `audit_entry.recorded` event an action call's entry is (`key: listener:<Listener>`).
- Updated dependencies [71b37fc]
- Updated dependencies [7a94bc4]
- Updated dependencies [a7eaed4]
- Updated dependencies [a8c358a]
- Updated dependencies [0b660e0]
- Updated dependencies [0b660e0]
- Updated dependencies [9c8d108]
- Updated dependencies [3c30885]
- Updated dependencies [c9cf778]
- Updated dependencies [1856ee0]
- Updated dependencies [ca7d004]
- Updated dependencies [eccdaf0]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [4f3f1ed]
- Updated dependencies [e070131]
- Updated dependencies [d675b4d]
- Updated dependencies [3df2c07]
- Updated dependencies [2d6bb63]
- Updated dependencies [7dc74f6]
- Updated dependencies [d9bf3c2]
- Updated dependencies [90f55b1]
- Updated dependencies [1c22c33]
- Updated dependencies [688cf0c]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
- Updated dependencies [79dc807]
- Updated dependencies [5fc0db7]
- Updated dependencies [b970c98]
- Updated dependencies [2bbc0e8]
  - @stackra/actions@0.4.0
  - @stackra/validation@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/database@0.4.0
  - @stackra/queue@0.4.0
  - @stackra/container@0.4.0
  - @stackra/events@0.4.0
  - @stackra/model@0.4.0
  - @stackra/versioning@0.4.0
  - @stackra/config@0.4.0
  - @stackra/errors@0.4.0
  - @stackra/locking@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- a60f4e9: The relay and the inbox run each consumer delivery and each receipt through the bound `CallIsolation` as the actor
  stored with the message, change or envelope, in its scope; one stored with none runs as a platform call (STA-1699, ADR
  0495). A run of changes now splits where the actor changes. With none bound they run in `Database.withScope` as before.
- Updated dependencies [a60f4e9]
- Updated dependencies [c4443b5]
- Updated dependencies [b00096a]
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
- Updated dependencies [23e556c]
- Updated dependencies [be75ede]
- Updated dependencies [a60f4e9]
  - @stackra/actions@0.3.0
  - @stackra/database@0.3.0
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/errors@0.3.0
  - @stackra/events@0.3.0
  - @stackra/locking@0.3.0
  - @stackra/model@0.3.0
  - @stackra/queue@0.3.0
  - @stackra/validation@0.3.0
  - @stackra/versioning@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [2d5a888]
- Updated dependencies [cfdcdf8]
- Updated dependencies [2d5a888]
- Updated dependencies [1a9259b]
- Updated dependencies [9085c41]
  - @stackra/actions@0.2.0
  - @stackra/database@0.2.0
  - @stackra/errors@0.2.0
  - @stackra/contracts@0.2.0
  - @stackra/queue@0.2.0
  - @stackra/locking@0.2.0
  - @stackra/versioning@0.2.0
  - @stackra/model@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/events@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- 0abe92d: A service's generated `#stackra/boot` now connects `EventBus` (when the service runs `@stackra/events` or
  `@stackra/outbox`) and `InboxService` (with `@stackra/outbox`) after the container is ready, and disconnects both
  when the shutdown signal aborts, so registered listeners, consumed-event subscribers and relays receive events. Add
  `EventBus#disconnect` (removes only the subscriptions `connect` made) and `InboxService#disconnect` (drops the relays).
- fb93026: Erasure fan-out, P0 part (data-layer gap gov6, ADR 0189 decision 2). @stackra/outbox adds `OutboxDriver.holding(value)`
  and `OutboxDriver.rewrite(id, data)` (memory and Postgres drivers; a custom driver must implement both) and
  `redactSubjectMessages(driver, subject, fields)`, which nulls the named fields in every held message, due, retrying or
  dead, whose payload names the subject. @stackra/search adds `SearchForgetService.forget(Model, ids)`, which drops rows
  from the search index and, for a semantic model, the vector index, and `passageIdOf`. @stackra/privacy's erasure saga
  gains a `redact` step before `shred` (its constructor now takes the `OutboxDriver`) and counts rewritten messages in
  the receipt as `outbox.message`; the new `UnindexErasedSubjectListener` removes the subject's remaining rows from search
  after `SubjectErased`.
- 3a9eb7e: Event `Change`s now run on delivery. `@stackra/versioning` adds `publishedVersions(subject, on)`, the older versions
  of an integration event still published before each change's sunset. The `@stackra/outbox` relay publishes an event at
  its current version and then at each of those versions (`<base>.v<from>`, data through `down`) under the same id; the
  inbox lifts an older version with `up` to the class this process has and leaves a newer one unclaimed, so listeners
  run once per id.
- 09080ac: Add the `broker` EventPublisher driver over @stackra/queue's `BrokerPublisher`, and the Postgres stores of the offline
  queue (`PostgresDeviceSequenceStoreDriver`, `PostgresOfflineCapStoreDriver`, `PostgresReplicaLogDriver` scoped by the
  caller's scope path) with migration `outbox.0003_create_offline_stores`.
- 0a20a9f: Outbox change feed (ADR 0078 and 0221, amended 2026-10-28). Row changes go to a retained, day-partitioned
  `outbox.changes` log (migration `outbox.0004_create_changes`) instead of being deleted on delivery; each change
  consumer reads it from its own cursor (`outbox.change_cursors`), with backoff and a stall that drops nothing.
  `RowChange` gains opt-in `before`/`after` values (the new `CapturesChanges({ values, exclude })` trait and
  `changeCaptureOf` in @stackra/model drop encrypted and `@Classified` fields). New: the `ChangeFeed` port with memory
  and Postgres drivers, `ChangeFeedService` (`replay`, `resume`, `backfill`), `ChangeFeed.maintain` (run daily by
  `data_maintenance.change_log.maintain`) and
  `outbox.changeRetentionDays`, `ChangeConsumer.consumeMany` with `coalesceChanges`, and the `@ConsumesChanges(Model)`
  facet, which gen turns into `registerChangeConsumers` rows. @stackra/database adds `NativeWriteWatcher` and
  `connectNativeWriteWatcher`, so `CrudService`'s native verbs report their rows to the feed.
- 2787c1e: Add `@stackra/outbox`: the transactional outbox, with the ORM flush writer that stores integration events and watched
  row changes in the producer's transaction, the relay that publishes them under a lock with backoff retries and dead
  letters, inbox deduplication by event id, the `OutboxDriver`, `InboxDriver` and `EventPublisher` ports with memory and
  Postgres drivers, the `EventOutbox` driver, `registerEventNames`, `registerChangeConsumers` and `OutboxConfig`.
- 3d34a5d: The change log maintenance and outbox prune jobs move to the add-on `@stackra/data-maintenance` (ADR 0462 decision 1),
  which holds their system-held permissions. `./node` no longer exports `MaintainChangeLogAction`, `PruneOutboxAction` or
  their input and output schemas; `.` adds `pruneOutbox(outbox, inbox, days, now)`, the work the prune job calls.
- 6745073: Retention engine (ADR 0134 decision 3, ADR 0189 decision 4). @stackra/model adds the
  `Retention({ keep, basis, policy: "archive" | "soft" | "hard" })` trait. @stackra/database adds `pruneRecords` and
  `pruneAllRecords`, which the nightly per-scope `data_maintenance.record.prune` job of `@stackra/data-maintenance` runs:
  expired rows are archived, soft-deleted or deleted in
  keyset chunks that ask the `HoldRegistry` with `Disposal.Retention`, and every `SoftDeletes` model's rows deleted
  more than 30 days ago are purged. @stackra/outbox adds `OutboxDriver.pruneDead`, the `outbox.pruneAfterDays` setting
  and `pruneOutbox`, which the daily `data_maintenance.outbox_message.prune` job runs to delete old dead letters and
  inbox ids.

### Patch Changes

- cc8db5e: Move the integration events' wire-name registry, `registerEventNames` and `EVENT_NAMES`, from `@stackra/outbox` down
  to `@stackra/events` (STA-1387). `@stackra/outbox` re-exports both, so its writers, inbox and existing callers are
  unchanged. Gen's `.stackra/gen/registrations.ts` now imports `registerEventNames` from `@stackra/events`, so a package
  below the outbox (`@stackra/actions`, with `AuditEntryRecorded` and `UsageRecorded`) registers its integration events
  without declaring `@stackra/outbox`, which would close a package cycle; gen no longer refuses it with
  `generated_dependency_missing`.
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
- 8c7a376: One public-id minter (STA-1380, ADR 0135). `@stackra/contracts` exports `mintPublicId(prefix, time?)`: the prefix and
  the lowercase Crockford base32 of a UUIDv7, in minting order within one process (also within one millisecond and when
  the clock steps back). `@stackra/model`'s `HasPublicId`, `@stackra/actions`' audit and usage events and
  `@stackra/outbox`'s writer all mint with it, so every `evt_` id has one form. The internal minters of actions (random
  lowercase), outbox (uppercase ULID) and model are removed. Ids already stored in the older forms keep working: the
  outbox's `evt_` check and the inbox's claim compare ids as strings.
- 150fa18: The relay's retry wait is the contracts `backoffDelay` over the queue's `JOB_BACKOFF`, unchanged. (stackra-223)
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [f81699d]
- Updated dependencies [f7fb4ad]
- Updated dependencies [e7a388a]
- Updated dependencies [68dd2a5]
- Updated dependencies [e0f2fc8]
- Updated dependencies [2787c1e]
- Updated dependencies [df3f38b]
- Updated dependencies [4413118]
- Updated dependencies [a6ec591]
- Updated dependencies [38fb3e2]
- Updated dependencies [0abe92d]
- Updated dependencies [bc4acfc]
- Updated dependencies [ae3d280]
- Updated dependencies [2787c1e]
- Updated dependencies [a1fd4d6]
- Updated dependencies [99665bb]
- Updated dependencies [8ead1a8]
- Updated dependencies [e7a388a]
- Updated dependencies [e0f2fc8]
- Updated dependencies [1a7597c]
- Updated dependencies [2787c1e]
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [94ae85f]
- Updated dependencies [dddbbcd]
- Updated dependencies [856995c]
- Updated dependencies [e7ee0a4]
- Updated dependencies [ca85d59]
- Updated dependencies [d72a734]
- Updated dependencies [9841d79]
- Updated dependencies [f6d1a76]
- Updated dependencies [c196bc6]
- Updated dependencies [49ab0e6]
- Updated dependencies [d156aa8]
- Updated dependencies [6d46e5e]
- Updated dependencies [2787c1e]
- Updated dependencies [38a5501]
- Updated dependencies [e0f2fc8]
- Updated dependencies [62c7ae1]
- Updated dependencies [c868bad]
- Updated dependencies [0d36f0d]
- Updated dependencies [a701ccb]
- Updated dependencies [a526605]
- Updated dependencies [da8bdbd]
- Updated dependencies [763e901]
- Updated dependencies [936fcb1]
- Updated dependencies [f11cbe8]
- Updated dependencies [f7a2d36]
- Updated dependencies [6bb8ea8]
- Updated dependencies [e45cd73]
- Updated dependencies [6006b78]
- Updated dependencies [483eb44]
- Updated dependencies [2787c1e]
- Updated dependencies [26f40ad]
- Updated dependencies [20f3fe9]
- Updated dependencies [3a9eb7e]
- Updated dependencies [cc8db5e]
- Updated dependencies [e7a388a]
- Updated dependencies [2787c1e]
- Updated dependencies [6f2c1f7]
- Updated dependencies [3d080e7]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [2787c1e]
- Updated dependencies [484dc58]
- Updated dependencies [396e384]
- Updated dependencies [d5e5ff8]
- Updated dependencies [9841d79]
- Updated dependencies [d156aa8]
- Updated dependencies [2787c1e]
- Updated dependencies [c580aa4]
- Updated dependencies [7e60fa9]
- Updated dependencies [b62c042]
- Updated dependencies [e52a367]
- Updated dependencies [914465a]
- Updated dependencies [59ac846]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [0a20a9f]
- Updated dependencies [d5f5acf]
- Updated dependencies [0e7eb1f]
- Updated dependencies [3d0354e]
- Updated dependencies [4ca7b80]
- Updated dependencies [6d0152d]
- Updated dependencies [1e26ab8]
- Updated dependencies [d72a734]
- Updated dependencies [2787c1e]
- Updated dependencies [3b19f6d]
- Updated dependencies [b163445]
- Updated dependencies [ae9621e]
- Updated dependencies [6745073]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [37e1aa8]
- Updated dependencies [37e1aa8]
- Updated dependencies [f746759]
- Updated dependencies [a31d463]
- Updated dependencies [158f6cf]
- Updated dependencies [62a97c0]
- Updated dependencies [47554e7]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [c3ff8a7]
- Updated dependencies [3e2fc84]
- Updated dependencies [5e8114b]
- Updated dependencies [2c0ea71]
- Updated dependencies [ab9cc36]
- Updated dependencies [f04fec9]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
  - @stackra/actions@0.1.0
  - @stackra/events@0.1.0
  - @stackra/locking@0.1.0
  - @stackra/config@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/database@0.1.0
  - @stackra/model@0.1.0
  - @stackra/errors@0.1.0
  - @stackra/versioning@0.1.0
  - @stackra/queue@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
