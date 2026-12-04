---
"@stackra/logger": minor
"@stackra/gen": patch
---

`OtlpConfig` falls back to the standard OpenTelemetry `OTEL_EXPORTER_OTLP_ENDPOINT` variable when runway sets no
`config.logger.otlp.endpoint` (loop 1 of 4 Dec, A8, question 3).

- The variable sets the new `fallbackEndpoint` field, and the drivers pick the collector from both. A runway
  `endpoint` always wins. With neither, the OTLP drivers send nothing, as before. No other OpenTelemetry variable is
  read: the collector's headers stay a secret by name.
- The variable is ambient: a value that is not a URL is ignored with one warning naming the variable (never its
  value), and boot goes on. A malformed runway `endpoint` still fails boot.
- The variable is not a secret: gen lists it as a `public` row of the logger's manifest `env` section
  (`AMBIENT_ENV_NAMES`), so `runway secrets sync` never asks a service hosting the logger for it. Gen's
  `#stackra/tracing` header names it, read from that row, as the fallback of an environment without a runway endpoint.

Compatibility: a process that already sets `OTEL_EXPORTER_OTLP_ENDPOINT` to a URL and has no runway endpoint now sends
to that collector. Regenerate (`stackra gen`): a service hosting the logger gains the public row in its manifest.
