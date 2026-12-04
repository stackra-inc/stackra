---
"@stackra/app": patch
---

`@stackra/app/server` exports `runningEnvironment()`, the one environment reader `createApp` already uses, so a
service's generated boot can ask it before it seeds under `stackra dev` (V7, loop 1 of 4 Dec). No behaviour changes.
