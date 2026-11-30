---
"@stackra/scheduler": minor
---

`encoreCronJobs(member)` names the stored schedules' minute tick after the service (`<member>-scheduler-schedules`,
from `schedulesCronJobId` of `@stackra/gen`), as gen now emits it, so two services of one Encore app no longer declare
the same CronJob id. Without `member` the tick keeps `scheduler-schedules` (STA-2932).
