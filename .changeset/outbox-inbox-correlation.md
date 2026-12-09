---
"@stackra/outbox": patch
---

An inbox receipt runs inside `withTelemetryContext` with its envelope's correlation id, scope and actor (STA-3949), so the listeners' log lines, pipeline calls (`callId`), reports and the events they write join the request that produced the event.
