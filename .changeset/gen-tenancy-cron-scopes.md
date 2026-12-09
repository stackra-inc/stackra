---
"@stackra/gen": patch
---

A service that declares `@stackra/tenancy` beside `@stackra/scheduler` gets the tenancy `CronScopes` driver as its
default (STA-3671): the port had two drivers there (the scheduler's `memory` one, which holds no scope, and tenancy's)
and nothing selecting one, so since the scheduler service is bound for the cron endpoints and the Workers Cron Triggers
every boot failed with `UnresolvedPortError` (the golden path's Workers app answered 500 on `/healthz`).
