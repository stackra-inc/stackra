---
"@stackra/errors": minor
---

One generated error contract (STA-3952, ADR 0232 amendment of 2026-12-09). Refusals now have an RFC 9457 form: `problemOf(source, context)` builds `application/problem+json` problem details from a refusal, a `{ kind, code?, retryable? }` or a new `TransportCode` (`method_not_allowed`, `payload_too_large`, `request_timeout`, `invalid_body`, `upstream_unavailable`). The body has `type` (the docs link of the code), `title`, `status`, `detail` and `instance`, and keeps every ADR 0140 envelope field with `kind` added. `fromProblem(body, { status })` reads a problem, an older envelope or Encore's typed `{ code, message, details }`. `problemResponse` answers a problem, and `problemTable()` returns the one table as data. `ErrorKind` meta gains each kind's `title`. New exports: `PROBLEM_CONTENT_TYPE`, `PROBLEM_DOCS` and the types `ProblemDetails`, `ProblemSource` and `ProblemContext`.
