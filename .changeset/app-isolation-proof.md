---
"@stackra/app": patch
---

A new integration test proves on real Postgres that a service booted through `createApp` from gen's wiring alone
(nothing bound by hand) persists a tenant-owned create, shows it to its own tenant, hides it from another and refuses a
call with no tenant. Test-only: `@stackra/gen`, `@stackra/model` and the packages the generated files import join the
dev dependencies; the published package is unchanged.
