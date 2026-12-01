---
"@stackra/scheduler": minor
---

`encoreCronJobs(member)` names every CronJob after the service, as gen now emits them: the stored schedules' minute
tick `<member>-scheduler-schedules` (`schedulesCronJobId` of `@stackra/gen`) and each cron action's
`<member>-<cronJobId(key)>` (`memberCronJobId`), so two services of one Encore app no longer declare the same CronJob
id. Without `member` the ids keep their unprefixed form (STA-2932).
