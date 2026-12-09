---
"@stackra/runway": patch
---

`runway secrets ensure` makes the tenant root key ring that `@stackra/tenancy`'s `secret` KeyProvider reads (ADR 0188,
amendment of 2026-12-08), so it is not an owner step (STA-3856). An environment needs the ring when its root
`defaults.service.config` selects `tenancy.tenant_keys.driver: secret`, or when a Worker binds `STACKRA_TENANT_ROOT_KEYS`.
That environment gets a `tenant-root-keys` secret (`r1:<32 random bytes, base64url>`) under the name `rootKeysSecret`
gives. It is made once in the vault and copied into the Secrets Store, and it is never printed or made again.
