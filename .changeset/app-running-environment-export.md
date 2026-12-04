---
"@stackra/app": minor
---

`@stackra/app/server` exports `runningEnvironment()`, the one environment reader `createApp` already uses, so a
service's generated boot can ask it before it seeds in `dev` (V7, loop 1 of 4 Dec). A new public export, so a minor.

`createApp` now closes the container when the `boot` hook rejects (a dev seeder, a refused connection) and aborts its
shutdown signal, so the pool and disposables are released before the rejection fails the process.
