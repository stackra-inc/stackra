---
"@stackra/queue": patch
"@stackra/outbox": patch
"@stackra/gen": patch
---

Run jobs and integration events on Cloudflare Queues for a Workers service (ADR 0542, STA-3397). `@stackra/queue/worker`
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
