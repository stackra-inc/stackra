---
"@stackra/gen": patch
"@stackra/iam": patch
"@stackra/platform": patch
"@stackra/sandbox": patch
"@stackra/access-log": patch
"@stackra/actions": patch
"@stackra/analytics": patch
"@stackra/app": patch
"@stackra/cache": patch
"@stackra/config": patch
"@stackra/database": patch
"@stackra/feature-flags": patch
"@stackra/filesystem": patch
"@stackra/identity": patch
"@stackra/licensing": patch
"@stackra/locking": patch
"@stackra/logger": patch
"@stackra/loyalty-kit": patch
"@stackra/market-packs": patch
"@stackra/media": patch
"@stackra/notifications": patch
"@stackra/outbox": patch
"@stackra/peripherals": patch
"@stackra/privacy": patch
"@stackra/queue": patch
"@stackra/realtime": patch
"@stackra/reports": patch
"@stackra/scheduler": patch
"@stackra/search": patch
"@stackra/settings": patch
"@stackra/storage": patch
"@stackra/tenancy": patch
"@stackra/workflow": patch
---

`stackra gen` refuses a service sent to Cloudflare Workers when a config class's own default selects a driver a
Worker cannot load and a Workers environment in `runway.yaml` leaves that field unset (STA-3791). Before, gen wrote
the wiring and every request failed at boot with `UnresolvedPortError` (`PrivacyConfig.store` defaulted to
`repository`, a `./node` driver without `worker` in its `runtimes`). The refusal is `worker_driver_not_loadable`,
like the other Workers refusals: it names the port, the driver and the config field, and its fix says which value to
set in the Workers environments' config or how to make the driver run on workerd. A host override's own default
counts ahead of the package's.

A package's manifest now records that default on each driver table (`configDefault`), only when it names a listed
candidate, so a host's gen can see it. The packages above carry the field in their regenerated manifests; nothing
else in them changes.
