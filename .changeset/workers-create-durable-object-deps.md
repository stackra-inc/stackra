---
"@stackra/cli": patch
---

`stackra create --target workers` gives each service `@stackra/locking` and `@stackra/cache`, the packages of the Durable Object classes the Workers preset binds, so a new Workers app type-checks on the first run (its Workers entry re-exports `LockObject` from `@stackra/locking/worker`).
