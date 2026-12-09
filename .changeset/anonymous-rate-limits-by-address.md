---
"@stackra/actions": minor
"@stackra/app": minor
"@stackra/clients": minor
"@stackra/contracts": minor
"@stackra/gen": patch
"@stackra/identity": patch
---

Security: anonymous callers are rate-limited by their network address (STA-3968, ADR 0217 amendment of 2026-12-09).
Before, an anonymous call with no visitor token got a new actor id on every call, and its buckets were keyed by that
id, so a declared `rateLimit` on a sign-in or waitlist action never refused it.

- `@stackra/actions`: the pipeline keys an anonymous caller's buckets by `networkKeyOf` of the call's client address
  (an IPv6 `/64` is one network), hashed, never by its actor id. `by: "principal"` is the network; `by: "tenant"` and
  the default per-scope bucket are the tenant's for the network. An anonymous call with no address shares one bucket.
  The per-address bucket also counts a `/64` as one.
- `@stackra/app`: `serveGuardedCall` hands the call its `client` (`resolveCallClient`): an edge-signed address in
  `stackra-forwarded-client` once its HMAC verifies under the bound `EdgeSigningKeys` (60 seconds), else the new
  `HttpConfig.clientAddressHeader` (empty by default), else the adapter's new `remoteAddress` (the socket on Node,
  `CF-Connecting-IP` on Workers). `VisitorIdentityService` falls back to the cookie when the header token does not
  verify.
- `@stackra/clients`: `forwardedFacts` sends the signed address as `stackra-forwarded-client`; its old name
  `Stackra-Visitor` was the visitor-token header in another case. Pass it the edge signing key.
- `@stackra/contracts`: `networkKeyOf` moves here from `@stackra/identity`; new `FORWARDED_CLIENT_HEADER` and the
  deprecated `LEGACY_FORWARDED_CLIENT_HEADER`, read for one release.
- `@stackra/gen`: the Encore adapter passes `remoteAddress: req.socket?.remoteAddress`. Run `stackra gen`.
- `@stackra/identity`: the code-send limits import `networkKeyOf` from `@stackra/contracts`.
