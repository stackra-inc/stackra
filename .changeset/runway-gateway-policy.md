---
"@stackra/runway": minor
---

`targets.cloudflare-workers.gateway` takes the API gateway's phase-2 policy (STA-3827), with defaults that keep an
existing gateway as it is:

- `auth`: `mode` (`passthrough` by default, or `verify`: the `verifier` service, the first routed one by default,
  verifies each caller once), and `signingKeys`, the job variable of the `STACKRA_EDGE_SIGNING_KEYS` secret.
- `telemetry`: `metrics`, `traces`, `logs` (all on), `logSampleRate`, the OTLP `endpoint` and `headersSecret`.
- `cors`: `origins` (none by default), `methods`, `headers`, `exposeHeaders`, `credentials`, `maxAgeSeconds`.
- `requestLimits`, `routes.<key>.requestLimits` and `routes.<key>.endpoints."<METHOD> <path>"`: `bodyBytes` and
  `rateLimit: { requests, windowSeconds, per: client | caller }` (`limits` stays the Worker's CPU limit).
- `environments.<env>.cors.origins` and `environments.<env>.telemetry.endpoint` replace the block's for one
  environment.

`gatewayPlanOf` carries the policy to gen; `renderGatewayConfig` adds the vars the gateway reads
(`STACKRA_ENVIRONMENT`, `OTEL_SERVICE_NAME`, `STACKRA_GATEWAY_CORS_ORIGINS`, `OTEL_EXPORTER_OTLP_ENDPOINT`); the new
`gatewaySecretsOf` names its secrets, which the Workers provider uploads with the gateway and refuses to deploy
without. `checkWorkersGateway` refuses a verifier that is not routed and a per-caller rate limit without
`auth.mode: verify`.
