---
"@stackra/gen": minor
---

A string field of a call-carrying shape (`Schema`, `Command`, `Change`) with no `@Str({ max })` now compiles to `z.string().max(4096)`, so one field can no longer carry a request-sized value (the body cap bounds the request, not each field). A stated `max`, however large, wins; configs, settings, models, events and stores are unchanged, and so is the manifest's JSON Schema. The generated adapter (`answerHttp`) also sets `apiSecurityHeaders()` on every answer (STA-3979, F2 and F10 of the 2026-12-09 security audit).
