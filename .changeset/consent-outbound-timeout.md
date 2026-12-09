---
"@stackra/consent": minor
---

`consentSnapshotHeaders` now posts to the consent endpoint through `outboundFetch` of `@stackra/transport` (ADR 0260, amendment 2026-12-09, STA-3923), so a hanging endpoint no longer holds up every API call that waits on these headers. New option `ConsentSnapshotHeadersOptions.timeout` (a `Duration`, default `OUTBOUND_DEFAULTS.authTimeout`, 5 seconds); past it the call goes without a snapshot, which the server reads as refused, as for a failed answer. The `fetch` option is now the terminal fetch `outboundFetch` sends through (a `Transport`, which the platform's `fetch` still satisfies).

Upgrade note: pass `timeout` from the app's configuration to change the 5-second default; a fake `fetch` passed in a test now receives one `Request` instead of a URL and an init.
