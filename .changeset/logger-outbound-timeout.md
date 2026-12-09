---
"@stackra/logger": minor
---

`OtlpConfig.timeoutMs` (default 10000, 100 to 60000), how long one OTLP send waits for the collector; a slower send is abandoned and its batch dropped and counted (ADR 0260 amendment 2026-12-09, STA-3923). This package cannot call `outboundFetch` (`@stackra/transport` depends on `@stackra/errors`, which depends on this package), so the exporter bounds its own request through an `AbortController`.

Upgrade note: nothing to change; the default is 10 seconds.
