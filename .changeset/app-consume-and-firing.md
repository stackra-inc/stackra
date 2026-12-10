---
"@stackra/app": minor
---

`ServerHandlers.run` takes `consume` (a delivered message: the call continues its producer's trace as a consumer span under its correlation id) and `firing` (a cron firing: a fresh `run_` id and the firing's root span). A Workers Cron Trigger firing now runs under a `run_` id in its root span `cron <expression>`, and a queue batch's shared correlation id is read with `messageTraceOf` (STA-3951).
