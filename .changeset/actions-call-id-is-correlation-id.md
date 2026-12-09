---
"@stackra/actions": minor
---

A call's `callId` is the request's correlation id (STA-3949). With no `callId` passed, the pipeline takes the correlation id of the work it runs in (a request, a queue message, a job, a firing, or the call that called it) and mints one only outside all of them, so a nested call and a queued job carry the request's id; a call id is no longer unique per call. Every call runs inside `withTelemetryContext` with its `callId`, scope and actor, so its log lines and error reports name them.
