---
"@stackra/gen": minor
---

The stored schedules' minute tick is now the CronJob `<member>-scheduler-schedules` (`schedulesCronJobId`, exported),
no longer `scheduler-schedules`: a CronJob id is unique across an Encore app, and every Stackra service of an app
declared the same one. A deployed service gets the renamed CronJob on its next deploy; Encore drops the old one.
