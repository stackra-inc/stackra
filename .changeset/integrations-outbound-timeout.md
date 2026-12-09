---
"@stackra/integrations": minor
---

Every provider call now goes through `outboundFetch` of `@stackra/transport` (ADR 0260, amendment 2026-12-09, STA-3923): the managed client's attempts (with the Integration's `timeout`, 30 seconds by default, unchanged, and one transport attempt, since the client keeps its own retries), the OAuth token exchange, refresh, client credentials and JWT bearer grants (`requestToken`), the revoke at disconnect, and the WAV of a SIP `play` step. New options: `auth.tokenTimeout` on the three OAuth auth types (a `Duration`, default `OUTBOUND_DEFAULTS.authTimeout`, 5 seconds, at most 5 minutes, checked when the Integration is declared), `TokenRequest.timeout` (the same default), and `SipTrunkOptions.playTimeout` (default `OUTBOUND_DEFAULTS.timeout`, 10 seconds). A token endpoint that does not answer in time is `ProviderUnavailableError` with the transport's `request_timed_out` as its cause; a network failure carries `upstream_unreachable` as its cause.

Upgrade note: nothing to change for the defaults; set `auth.tokenTimeout` on an Integration whose token endpoint is slower than 5 seconds, and pass `timeout` to a direct `requestToken` call from your own configuration. A test that stubs the global `fetch` now receives one `Request` instead of a URL and an init.
