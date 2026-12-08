---
"@stackra/tenancy": minor
---

A `secret` driver of `KeyProvider` (`SecretKeyProviderDriver`, STA-3671, ADR 0188 amendment of 2026-12-08): a root key
read by name from the bound `SecretStore` (`STACKRA_TENANT_ROOT_KEYS`, renamed by `TenantKeysConfig.rootKeysSecret`;
on Cloudflare Workers it lives in the Secrets Store) wraps each tenant's data keys with Web Crypto (AES-256-GCM key
wrapping, the tenant, key id and root version bound as additional data). It runs on the engine and on Workers
(`runtimes: ["node", "worker"]`) and keeps nothing an isolate needs beyond a cache, so data one isolate sealed another
opens. The root key is versioned (`r2:…,r1:…`, the highest current): `rewrap()` re-wraps a tenant's keys under the
current version, appended to the new append-only `tenancy.tenant_data_key_wraps` table (migration `0003`), and
`pending()` counts the keys the old version is still needed for. An unset or malformed root key fails the first
resolve, naming the secret only.
`TenantDataKeyStore` gains `wrapsOf` and `addWrap` with defaults, so an existing store driver keeps working; the
`postgres` store runs on Workers too. `importTenantRootKeys`, `wrapTenantDataKey` and `unwrapTenantDataKey` are
exported from `./node` for tools, and `wrappedByOf` from `.`.
