---
"@stackra/documents": patch
---

The Gotenberg drivers and the Documenso presigned-store transfers go through `outboundFetch` of `@stackra/transport` (ADR 0260, amendment 2026-12-09), keeping the timeouts they already had (`gotenbergTimeoutMs`, default 30000, and the Documenso Connection's `timeoutMs`); no config field is added. The transfer's `PUT` and `GET` are idempotent, so the transport repeats one once after a transient failure. `PdfEngineFailedError` and `ProviderUnavailableError` now carry the transport's refusal (`request_timed_out`, `upstream_unreachable`, `upstream_failed` or `upstream_refused`) as their `cause`. Upgrade note: none for a host; a test that stubs the global `fetch` reads one `Request` argument instead of `(url, init)` (STA-3923).
