---
"@stackra/clients": minor
---

Generated clients decode refusal bodies with `fromProblem` of `@stackra/errors` (STA-3952). That covers RFC 9457 problem details, an older envelope, and Encore's typed `{ code, message, details }`. A decoded refusal carries the problem as `problem`: the docs link (`type`), `title`, `status` and `correlationId`. A non-JSON error body is still a `TransportError` with its status.
