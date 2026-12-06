---
"@stackra/scheduler": minor
"@stackra/gen": minor
"@stackra/workflow": minor
---

Run the scheduler from Cloudflare Cron Triggers on the Workers target (ADR 0542, STA-3397).

- `@stackra/scheduler/worker` `dispatchScheduled(controller, container, plan, tasks?)` runs what the generated plan says
  for the expression that fired: `tick` at the firing's scheduled time (with or without the cron actions), `fire` for
  each cron action key, then the named minute tasks the entry hands it (`relay`, `workflows`). A late firing runs the
  slot it was scheduled for; overlapping firings push each run once (the tick lock plus the fire record). An
  unplanned expression is reported as `CronTriggerUnplannedError` and a task with no handler as
  `CronTriggerTaskMissingError`; each firing logs `scheduler.cron_dispatched` and records `scheduler.cron.*` metrics.
- `SchedulerService.fire(key, at?)` takes the instant whose slot fires; the engine's CronJob call is unchanged.
- `scheduler.workers` gains `maxTriggers` (default 5) and `tickCron` must be five valid cron fields.
- `runScheduleConformance` (`./testing`) is filled: seven cases every `ScheduleDriver` passes; the memory driver skips
  `schedule.transaction`.
- `PostgresScheduleDriver` and `PostgresWorkflowJournalDriver` declare `runtimes: ["node", "worker"]`.
- `@stackra/gen`: `workerCronsOf` plans the Cron Triggers (`tick` or `triggers` mode, grouped expressions, the
  `relay` and `workflows` tasks, a fallback to `tick` past `maxTriggers`), `cronTriggerPlanOf` turns them into the
  plan the entry embeds, `checkWorkerCrons` warns on the fallback or on settings the Workers environments disagree on,
  with `WORKER_CRON_DEFAULTS`, `WORKER_CRON_TASKS` and the `WorkerCronPlan` type.
  Each trigger is written in Cloudflare's form: the day of the week by name (Cloudflare counts 1 as Sunday), and an
  action that sets both the day of the month and the day of the week stays with the minute tick.
- `@stackra/workflow`: `tickWorkflows(container, at)` runs one native runner pass from the minute trigger.
