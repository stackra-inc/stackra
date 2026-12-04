---
"@stackra/logger": minor
"@stackra/gen": patch
---

`OtlpConfig` falls back to the standard OpenTelemetry `OTEL_EXPORTER_OTLP_ENDPOINT` variable when runway sets no
`config.logger.otlp.endpoint` (loop 1 of 4 Dec, A8, question 3).

- A runway `endpoint` always wins, since runway's values apply after the environment. With neither, the OTLP drivers
  send nothing, as before. No other OpenTelemetry variable is read: the collector's headers stay a secret by name.
- The logger's manifest gains the variable as a `config` row of its `env` section, and gen's `#stackra/tracing` header
  names it, read from that row, as the fallback of an environment without a runway endpoint.

Compatibility: a process that already sets `OTEL_EXPORTER_OTLP_ENDPOINT` and has no runway endpoint now sends to that
collector. Regenerate (`stackra gen`) to refresh the tracing header.
