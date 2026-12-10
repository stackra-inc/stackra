---
"@stackra/queue": minor
---

Jobs carry their trace (STA-3951). `QueuedJob`, `PushOptions` and `BrokerMessage` gain `traceparent` and `tracestate` (`BrokerMessage` also `correlationId`); `QueueService` stamps a pushed job from the running span; every broker driver puts the job's trace context on the message; the stored-job worker and the Workers `consumeJobBatch` continue it as a `process queue.<name>` consumer span under the job's `causedBy`. New migration `queue.0004_add_job_trace_context` adds two nullable columns to `queue.jobs`: run it before deploying, since the Postgres drivers read both. See the 0.38 upgrade note, "Trace context rides every message, job, event and cron firing".
