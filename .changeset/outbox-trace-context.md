---
"@stackra/outbox": minor
---

Each outbox message carries the flushing span's `traceparent` and `tracestate` in its `meta` beside the correlation id, the broker event publisher copies the envelope's trace context onto the broker message, and the Workers `consumeEventBatch` continues each message's trace as a consumer span under its producer's correlation id (STA-3951).
