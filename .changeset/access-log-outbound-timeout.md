---
"@stackra/access-log": minor
---

`HttpsAuditExportSinkDriver` now posts each audit batch through `outboundFetch` of `@stackra/transport` (ADR 0260, amendment 2026-12-09, STA-3923), so a collector that never answers no longer holds the export run open. New `AccessLogConfig` field `exportTimeout` (a `Duration`, default `OUTBOUND_DEFAULTS.timeout`, 10 seconds, at most 5 minutes): how long one batch may wait; past it the batch fails as `AuditExportFailedError` (retryable) with the transport's `request_timed_out` as its cause.

Upgrade note: set `access_log.exportTimeout` only when your SIEM collector needs longer than 10 seconds to accept a batch; a test that stubs the global `fetch` now receives one `Request` instead of a URL and an init.
