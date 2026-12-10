---
"@stackra/gen": minor
---

The product API gateway gen writes now does what Encore's gateway does on the Node target (STA-3827, phase 2). The
plan's policy goes into its table, each part optional, so a plan without it writes the phase-1 gateway:

- **Auth** (`auth.mode: verify`): a route not marked anonymous needs a credential (401 `request_refused` otherwise);
  the gateway asks the `auth.verifier` service once at `POST /-/gateway/admit`, signed with the newest
  `STACKRA_EDGE_SIGNING_KEYS` key, and signs the verified caller onto the call it forwards
  (`x-stackra-gateway-actor`, `-timestamp`, `-nonce`, `-signature`). The verifier's 401 or 403 comes back as
  `request_refused`; a verifier that fails, or no key, is 503. Public routes are never authenticated at the gateway.
- **Metrics, spans and logs**: `stackra.gateway.requests`, `stackra.gateway.request.duration_ms` and
  `stackra.gateway.errors` per service, method, route template, status and status class, and one server span per
  request continuing the W3C trace, sent as OTLP/JSON to `OTEL_EXPORTER_OTLP_ENDPOINT` (delta temporality, through
  `waitUntil`); one `gateway.request` JSON log line per request with no credential, body or query.
- **CORS**: with `STACKRA_GATEWAY_CORS_ORIGINS` set, preflights are answered at the gateway (204, or 403
  `origin_not_allowed`) and answers carry the gateway's CORS headers.
- **Limits**: per gateway, service or `<METHOD> <path>` route, a body cap (413 `payload_too_large`) and a rate limit
  counted by the verifier's `RateLimitStore` (429 `rate_limited` with `Retry-After` and `RateLimit-*`).

`emitGatewayWorker` refuses a verifier that is not routed, an endpoint limit naming no route and an out-of-range
limit or CORS value.
