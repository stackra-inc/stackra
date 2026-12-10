---
"@stackra/logger": minor
---

The OTLP tracer opens a continued trace's first span as a `consumer` span (OTLP kind 5) with a link to the producer's span when `continueTrace` is called with `{ kind: "consumer" }`, and lays each span's trace flags and the trace's `tracestate` into the telemetry context, so a message produced inside it carries the right `traceparent` (STA-3951).
