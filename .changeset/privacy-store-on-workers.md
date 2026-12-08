---
"@stackra/privacy": patch
---

The `repository` driver of `PersonalDataStore` (`RepositoryPersonalDataStoreDriver`, the default) now declares `runtimes: ["node", "worker"]`, in its class and in the manifest. It reaches the database only through `repositoryOf`, so a service sent to `cloudflare-workers` keeps it in the Workers wiring. Before, that wiring held only `memory`, and every request of a new `stackra create --target workers` app failed at boot with `No driver is bound to PersonalDataStore: config:privacy.store is "repository"` (STA-3765).
