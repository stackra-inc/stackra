---
"@stackra/app": minor
---

The issuer's discovery document and key set are now fetched through `outboundFetch` (ADR 0260, amendment 2026-12-09, STA-3923), so a hanging issuer no longer blocks every authenticated request. New `BearerConfig` field `keysTimeout` (a `Duration`, default `OUTBOUND_DEFAULTS.authTimeout`, 5 seconds, at most 5 minutes): how long one fetch may wait; the `oidc` `JsonWebKeys` driver passes it. A failing issuer now throws the transport's catalogued refusals (`request_timed_out`, `upstream_unreachable`, `upstream_failed`, `upstream_refused`) instead of a plain `Error`. `jwksKeySource`'s third argument is now an options object `{ timeout, fetch }` (a terminal fetch for tests) instead of a fetch function.

Upgrade note: a caller of `jwksKeySource(issuer, seconds, fetcher)` passes `{ fetch: fetcher }` instead, and passes `{ timeout }` from its own configuration; set `app.bearer.keysTimeout` only to change the 5-second default.
