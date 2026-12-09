---
"@stackra/gen": patch
---

`stackra gen` now refuses a service on `@stackra/outbox` whose `preview`, `staging` or `production` environment publishes integration events through the `broker` publisher (`outbox.publisher`'s default) while `queue.broker.driver` is `memory` (its default when unset), and warns of the same pair in `dev` (`outbox_broker_in_memory`, STA-3846). The memory broker is an in-process broker no inbox subscribes to, so the outbox relay handed each event to it and deleted the row, and the event never arrived. Set `queue.broker.driver` to `topic` on the service runtime (the local runtime serves the topics in dev too), `cloudflare_queues` on Workers or `valkey` on-prem, or set `outbox.publisher: inbox` for a single process. The Workers wiring tests of gen now run in the unit tier: they had the `.worker.test.ts` infix, which the unit tier leaves to the workerd tier, so CI never ran them.
