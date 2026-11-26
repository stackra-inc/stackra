---
"@stackra/gen": patch
---

A service that declares `@stackra/scheduler` and `@stackra/tenancy` now binds the scheduler's `CronScopes` port to
tenancy's `tenancy` driver by default, so a `perScope` cron runs once per tenant node instead of nowhere (the
scheduler's memory driver lists no scope) and the boot no longer has two candidates and nothing to choose between
them; a host can still pick another driver (STA-2856).
