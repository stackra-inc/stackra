---
"@stackra/gen": patch
---

A service that runs `@stackra/scheduler` now has `SchedulerService` bound in its wiring, on the engine and on Workers. The generated Encore cron endpoints and the Workers Cron Triggers (`dispatchScheduled`) resolve it from the container, and nothing injects it, so every minute tick failed with "Nothing binds SchedulerService" (found by the golden path on local workerd, STA-3765).
