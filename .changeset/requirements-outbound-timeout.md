---
"@stackra/requirements": patch
---

`requirementsApiOf` calls the API through `outboundFetch` (ADR 0260 amendment 2026-12-09, STA-3923) and takes an optional `timeout` (a `Duration`, `OUTBOUND_DEFAULTS.timeout`, 10 seconds, when absent) and a `fetch` terminal instead of `fetch`. A timeout or an unreachable server throws the transport's `request_timed_out` or `upstream_unreachable`; a non-2xx answer still throws `requirements_http_<status>`.

Upgrade note: a caller that passed `fetch: typeof fetch` passes a terminal `(request: Request) => Promise<Response>` instead. `@stackra/requirements` now depends on `@stackra/transport`.
