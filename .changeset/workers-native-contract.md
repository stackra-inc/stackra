---
"@stackra/app": minor
"@stackra/cache": minor
"@stackra/container": minor
"@stackra/database": minor
"@stackra/filesystem": minor
"@stackra/gen": minor
"@stackra/locking": minor
"@stackra/oxlint-config": minor
"@stackra/outbox": minor
"@stackra/queue": minor
"@stackra/realtime": minor
"@stackra/runway": minor
"@stackra/scheduler": minor
---

Declare the Cloudflare Workers service target of ADR 0542 (STA-3397). Each package that owns a port gains a `./worker`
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
