---
"@stackra/identity": minor
---

Identity's step-up check and API-key store run on Cloudflare Workers (STA-3670, ADR 0542 decision 5):

- `IdentityStepUpCheckDriver` (`StepUpCheck`, `identity`) and `ServiceApiKeyStoreDriver` (`ApiKeyStore`, `service`)
  declare `runtimes: ["node", "worker"]`. A service sent to `cloudflare-workers` keeps them, so an action with
  `stepUp` is checked there and an API-key call reads identity, instead of gen refusing the service.
- On Workers the API-key cache is one per isolate; a revoked key still stops at the cache window at the latest.
- A new `worker` test tier (`test:worker`) bundles a fixture Worker with wrangler and runs both drivers on workerd.
