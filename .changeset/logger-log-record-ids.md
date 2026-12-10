---
"@stackra/logger": minor
---

Every log line names the request it belongs to (STA-3949). `LogRecord` gains `requestId`, `traceId`, `spanId`, `scopeId` and `actorId`, which `ChannelLoggerDriver` reads from the `TelemetryContext`; a caller passes none of them. The OTLP log body sets each record's `traceId` and `spanId` and adds `requestId`, `scopeId` and `actorId` attributes. Every OTLP resource (logs, traces, metrics) now carries `service.version` and `deployment.environment` when the new `OtlpConfig` fields `serviceVersion` and `environment` are set, and the logs resource gains the `telemetry.sdk.*` attributes the other signals had. `OtlpTracerDriver` lays each span's ids and the call's correlation id into the `TelemetryContext` while its work runs, and a span outside every carrier takes the context's correlation id as its `requestId`.
