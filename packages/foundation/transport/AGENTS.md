# AGENTS — @stackra/transport

<!--
Stackra file contract:
Purpose: the agent rules of @stackra/transport.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0138; ADR 0140; owner D10 2026-10-28 (stackra-223: one RetryPolicy, backoffDelay and Duration).
-->

The HTTP client pipeline. Member at `packages/foundation/transport` (`tier:lib`), in the programming model v3.1 shape
(ADR 0294, 0305). Entries `.` and `./native`.

## Where code goes

| You are writing…                | It goes in…                                 |
| ------------------------------- | ------------------------------------------- |
| A middleware or a stream reader | `src/core/functions/<name>.function.ts`     |
| A type                          | `src/core/types/<name>.type.ts`             |
| A constant                      | `src/core/constants/<name>.constant.ts`     |
| A refusal                       | `src/core/errors/<name>.error.ts`           |
| Expo-only code                  | `src/native/<name>/`                        |
| A test                          | `__tests__/<name>.<kind>.test.ts` beside it |

## Entries and barrels

- `src/{core,native}/index.ts` are stand-in barrels until gen writes the entry barrels (STA-339); add every new public
  file to its barrel and to that entry's `index.test.ts`.
- `nativeFetch` is exported from `./native` only; `./native` imports `.` through the `#core` alias.

## This package

- The pipeline speaks the platform's `Request` and `Response`; never add a wrapper type.
- A middleware never mutates the request it is given: header middleware go through `withHeader`.
- `retry` repeats only what is safe to repeat (idempotent method or `Idempotency-Key`). Never loosen that.
- Retryable statuses come from `ErrorKind` (`RETRYABLE_STATUSES`); never write a status list by hand (ADR 0140).
- `TransportError` belongs to `@stackra/clients`; `RetryOn`, `RetryPolicy` and `backoffDelay` belong to
  `@stackra/contracts` (stackra-223). Declare none of them here.
- Use `AbortController` and `setTimeout`, not `AbortSignal.timeout` or `AbortSignal.any` (Hermes lacks them).
- `outboundFetch` is the one function in Stackra that calls the platform's `fetch` for a call outside the process
  (ADR 0260 amendment 2026-12-09); it composes `createTransport`, `retry` and `timeout` and never copies them. Keep
  it isomorphic (Node, Workers, browsers, Hermes), keep the caller's abort as the platform's `AbortError`, and keep
  every refusal and `OutboundOutcome` to the host and status: never a path, query, header or body.
- `addOutboundObserver` is the observability hook only; metrics and spans are built by the observability work, not
  here.
- No parameter properties, no `#private` fields, no decorators in its own source: it keeps to erasable syntax, though its
  `decorators-react` preset turns the check off so tsc can read the decorated sources of @stackra/config and
  @stackra/errors.
- `traceContext` reads `tracer.traceparent()` per request; keep it outside `retry` so every attempt has one parent.

## Rules that fail the build

- A package never imports an app, a service, `encore.dev`/`~encore/*`, or another package's `src/`.
- Versions are `catalog:<name>` or `workspace:*` only.
- Coverage meets the shared gate (lines/functions 80, branches 70).

## PII

| Data                        | Where              | Handling                                                                                  |
| --------------------------- | ------------------ | ----------------------------------------------------------------------------------------- |
| Bearer token                | `bearerToken`      | Asked per request from the caller's source; never stored or logged.                       |
| Request and response bodies | the whole pipeline | Passed through; never stored or logged. `RequestTimedOutError` carries only the duration. |
| Upstream URL                | `outboundFetch`    | Refusals and observer outcomes carry the host only, never the path or the query.          |
