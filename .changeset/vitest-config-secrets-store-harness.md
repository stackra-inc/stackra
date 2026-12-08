---
"@stackra/vitest-config": patch
---

`startWorkerHarness` takes Secrets Store bindings (`secretsStoreSecrets`, binding name to `{ storeId, secretName,
value }`): Miniflare's local store holds a test's own value, written before the first request, and a binding with no
value reads as an unset secret (STA-3671).
