---
"@stackra/queue": patch
---

A job pushed without `causedBy` takes the correlation id of the running work (the request, message or Cron Trigger firing that queued it), so the job's run joins that id (STA-3949).
