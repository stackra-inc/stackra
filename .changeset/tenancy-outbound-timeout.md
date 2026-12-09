---
"@stackra/tenancy": patch
---

`CloudflareCustomHostnamesDriver` now calls Cloudflare through `outboundFetch` of `@stackra/transport` (ADR 0260, amendment 2026-12-09, STA-3923), still bounded by the existing `CustomHostnamesConfig.timeoutSeconds` (15 seconds by default; no new field) and sent once per step. A timeout or network failure is still `CustomHostnamesUnavailableError`, now with the transport's `request_timed_out` or `upstream_unreachable` as its cause.

Upgrade note: nothing to change; a test that stubs the global `fetch` now receives one `Request` instead of a URL and an init.
