---
"@stackra/gen": none
---

Tests only, no release: the otlp-tracing, encore-resources and encore-shared-cluster golden fixtures give their production config a real broker (`queue.broker.driver: topic`). Their services declare @stackra/outbox, and since gen refuses an outbox on the in-memory broker in a deployed environment (`outbox_broker_in_memory`) those three fixtures wrote nothing; their expected `runway-config.ts` now carries the broker setting (STA-3846).
