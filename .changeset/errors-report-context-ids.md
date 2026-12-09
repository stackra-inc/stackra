---
"@stackra/errors": minor
---

`ErrorReportContext` gains `traceId`, `spanId` and `scopeId` (STA-3949). The Sentry driver fills every id the caller left out from the `TelemetryContext` of the work that reported, tags the scope (`scope_id`) beside `correlation_id`, and sends the trace and span as `contexts.trace`, so a crash report links to its trace and names the same correlation id as the error envelope.
