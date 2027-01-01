---
"@stackra/app": minor
---

A service on Workers trusts the caller its product's API gateway verified once (STA-3827; ADR 0209, amendment of
2026-12-09). The gateway asks one service to admit a call at the internal route `POST /-/gateway/admit`
(`GATEWAY_CALL.admitRoute`): `answerGatewayAdmit` checks the gateway's signature (HMAC-SHA256 under the edge signing
keys, a 60-second window and a one-time nonce claimed in the edge nonce store), verifies the credential headers with
the service's own `CallAuthenticator`, and takes the call's rate-limit tokens from the bound `RateLimitStore` (per
caller or per client address; a store that is missing or fails lets the call through as `degraded`). The gateway then
signs the verified caller onto the call it forwards (`GatewayHeader`, `signGatewayMessage`); the edge guard checks that
signature over the method, path and caller (`verifyGatewayMessage`), and `serveGuardedCall` runs the call as that
actor, with an API key's call options, without verifying the credential again. A forged, re-pointed, stale or
replayed caller is the generic 401, and the signed host tenant still wins (403). A request with no gateway header is
authenticated in the service as before.
