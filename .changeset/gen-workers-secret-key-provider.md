---
"@stackra/gen": patch
---

On Cloudflare Workers, `KeyProvider` runs on its `secret` driver only (STA-3671, ADR 0188 amendment of 2026-12-08), and
gen says so: a Workers environment that leaves `tenancy.tenant_keys.driver` or `store` unset, or sets `store: memory`
(keys in one isolate), is refused (`worker_driver_not_loadable`), and one on `secret` whose Secrets Store refs do not list its root key
(`STACKRA_TENANT_ROOT_KEYS`, or the name `rootKeysSecret` gives) is refused with the new code
`worker_secret_not_in_store`. The Workers facts list that secret, so Runway binds it from the Secrets Store. `KmsClient`
stays not available on Workers in this release, and its refusal now points to the `secret` KeyProvider.
