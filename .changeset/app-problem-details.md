---
"@stackra/app": minor
---

Every refusal the HTTP adapters answer is now RFC 9457 problem details (`application/problem+json`), built from the one error table of `@stackra/errors` (STA-3952). This covers `answerRefusal`, `answerFailure`, the guarded call's `request_refused`, `request_timeout`, `invalid_body` and `payload_too_large`, the Workers service's 404, 405 and upgrade refusal, the Workers bundle's answers and the load-shedding 503. Statuses are unchanged, and the body keeps every envelope field. `serveTypedCall` takes `correlationId` and `reporter`. Given a reporter, a non-refusal error is reported once and answered as the `internal` problem instead of propagating. `TypedCallAnswer.envelope` is typed `ProblemDetails`. See the 0.38 upgrade note, "Refusals answer RFC 9457 problem details".
