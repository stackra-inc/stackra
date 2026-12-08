---
"@stackra/cli": patch
---

`stackra new` adds `@stackra/locking` to a tenancy service with the actions, events, queues and scheduler it already
adds: gen now binds `SchedulerService` for the service's crons, and its tick lock is `@stackra/locking`'s `Locks`, so
the first `stackra gen` after the scaffold would otherwise stop on `generated_dependency_missing` (STA-3273).
