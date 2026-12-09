---
"@stackra/contracts": minor
---

One correlation id from the edge to the outbox (ADR 0147 amendment of 2026-12-09, STA-3949). New: `REQUEST_ID_HEADER` (`x-request-id`, the one header a request id travels in), `LEGACY_REQUEST_ID_HEADERS` (`x-figentra-request-id`, accepted until 0.38.0), `requestIdOf(headers)`, and the `TelemetryContext` of the running work with `withTelemetryContext(ids, work)` and `currentTelemetryContext()`, which carry the correlation id, the trace and span, the tenant and the actor across `await` so a log line or an error report names them without its caller passing them. The `Tracer` port gains `current()` (the current span's `TraceIds`) and `flush()`, both with defaults, so an existing driver keeps compiling; `TraceCarrier` gains `tracestate`.
