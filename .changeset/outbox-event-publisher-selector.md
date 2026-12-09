---
"@stackra/outbox": patch
"@stackra/runway": patch
---

`EventPublisher` now has a config selector, `outbox.publisher` (`broker` by default, or `inbox`), so `stackra gen` no longer refuses a service on `@stackra/outbox` sent to `cloudflare-workers` with `worker_driver_not_loadable outbox.EventPublisher` (STA-3846). Before, the port had no config field to select a driver, so gen could not tell which of `broker` and the Node-only `inbox` a Worker would run. Now the Workers wiring lists `broker` under the selector: the relay's minute Cron Trigger publishes each due outbox row through it to Cloudflare Queues (`queue.broker.driver: cloudflare_queues`), with the event id as the message id, and a failed send leaves the row in the outbox for its backoff. A Workers environment that selects `inbox` is refused. The Workers preset (`WORKERS_SERVICE_CONFIG`) now sets `outbox.publisher: broker`. On the engine, a service that sets nothing publishes through `broker` too; set `outbox.publisher: inbox` in runway for a single process that delivers only to its own inbox.
