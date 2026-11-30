---
"@stackra/app": minor
---

`@stackra/app/server` adds `serveTypedCall`, the one path of every generated typed Encore endpoint: it runs the request
guards over the request Encore received, takes the actor the app's own auth handler verified, keeps the anonymous and
edge-signed tenant rules of `serveGuardedCall`, runs the call and answers its output as JSON with its `Cache-Control`
value (`private, no-store` for every authenticated answer, ADR 0325 rule 22; `no-store` otherwise) or a refusal as an
Encore error code (`ENCORE_ERROR_CODES`) with its envelope. No user token is held for forwarding. It fails closed
on an API key: an `api_client` actor, or auth data holding a field of `TYPED_KEY_FIELDS` (`call`, `credential`,
`scopes`, `sandbox`) or of the host's `keyFields`, is refused with the generic 403 (STA-2934).
