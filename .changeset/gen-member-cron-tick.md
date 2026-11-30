---
"@stackra/gen": minor
---

Every CronJob a service emits is now named after the member: the stored schedules' minute tick is
`<member>-scheduler-schedules` (`schedulesCronJobId`, exported), no longer `scheduler-schedules`, and each cron action's
is `<member>-<cronJobId(key)>` (`memberCronJobId`, exported). A CronJob id is unique across an Encore app, and two
Stackra services of one app declared the same tick, or the same cron action when both hosted one package. A deployed
service gets the renamed CronJobs on its next deploy; Encore drops the old ones.
