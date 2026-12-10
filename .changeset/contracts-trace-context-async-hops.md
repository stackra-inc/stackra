---
"@stackra/contracts": minor
---

Trace context across every async hop (ADR 0147 amendment of 2026-12-09 (b), STA-3951). New: `MessageTrace` (the `traceparent`, `tracestate` and `correlationId` every envelope carries), `currentMessageTrace()` (what a producer stamps, read from the telemetry context), `messageTraceOf(message)` (the one reader of a delivered message, job or envelope; malformed fields are dropped, `MESSAGE_TRACE_PATTERNS`), `continueMessageTrace(tracer, trace, consumption, work)` (runs a consumer under the producer's correlation id in a `process <destination>` consumer span), `runCronFiring(tracer, name, work)` (a fresh `run_` id and the firing's root span), `MessageConsumption` and `ContinueTraceOptions`. `Tracer.continueTrace` takes an optional third argument `{ kind: "server" | "consumer" }`; an existing driver keeps compiling. `TelemetryContext` gains `traceFlags` and `tracestate`.
