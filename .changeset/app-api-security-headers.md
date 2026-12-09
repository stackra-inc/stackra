---
"@stackra/app": minor
---

Every API answer carries security headers by default. `apiSecurityHeaders()` (exported from `@stackra/app/server`) returns `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, a `Content-Security-Policy` that allows nothing, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-site` and a two-year `Strict-Transport-Security`; the generated `answerHttp` and the Workers `answerWorkerCall` set them on every answer, replacing a handler's own value. A JSON API needs no edit; regenerate with `stackra gen` (STA-3979, F2 of the 2026-12-09 security audit).
