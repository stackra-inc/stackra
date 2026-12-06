---
"@stackra/app": patch
"@stackra/gen": patch
"@stackra/queue": patch
"@stackra/runway": patch
"@stackra/infra-cloudflare": patch
---

Join the seven Workers lanes into one target and close the gaps between them (ADR 0542, STA-3397).

`@stackra/app/worker`: readiness on Workers uses the same single-flight, cached round as the engine (`readinessOf`), so
`/readyz` answers the bare `ready` or `not_ready` body and a newly down indicator is reported once as a `NotReadyError`.
A queue batch finds its handler by its exact name or by the name after the per-environment prefix Runway deploys the
queue under (`{environment}-` by default), so staging and production queues reach their handlers without a separate
entry per environment. The entry also exports `RequestGuard`, `CorsConfig`, `HttpConfig` and `VisitorConfig`, so a
Worker never imports the Node-only `./server` entry for them.

`@stackra/gen`: the Workers entry embeds the scheduler planner's Cron Trigger plan as it is (`cronTriggerPlanOf`) and
hands every named minute task to `dispatchScheduled`, each a step of its own after the tick. A new `sweep` task runs the
queue's overdue-job sweep (`publishDueJobs`) for every service that runs `@stackra/queue`, after the outbox relay, so a
failed relay never holds the sweep back and no job is stranded without a message.

`@stackra/queue`: the engine's work loop keeps beating its heartbeat while an attempt runs through the shared job
runner (`JobRunnerContext.during`); `process`, `drain` and the Workers consumer run the attempt as before.

`@stackra/runway`: a Worker member's `vars` or `secrets` may not name `STACKRA_WORKER_PLATFORM`
(`WORKER_RESERVED_VARIABLES`), which would let a deployed Worker read as a developer machine.

`@stackra/infra-cloudflare`: every Hyperdrive configuration `workerServiceResources` declares has query caching
disabled, so a cached read can never answer another tenant's rows.
