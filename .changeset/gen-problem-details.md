---
"@stackra/gen": minor
---

Gen writes the error contract from the one table of `@stackra/errors` (STA-3952):

- The gateway Worker gets its refusal rows as `PROBLEMS` and answers `application/problem+json`. Its `method_not_allowed` and `upstream_unavailable` are `TransportCode`s.
- `openapi.json` has one problem response per kind status and the `StackraProblem` schema, instead of a single `default` `Refusal` response.
- Typed Encore endpoints pass the call's correlation id and `app.reporter` to `serveTypedCall`, and throw the problem as the `APIError`'s details.
- The TypeScript, Python and PHP SDKs decode problem details into `ApiError` with `kind`, `retryable`, `type`, `title` and `correlationId`. A non-JSON error body no longer throws a parse error.

Run `stackra gen`.
