# AGENTS — @stackra/app

<!--
Stackra file contract:
Purpose: the agent rules of @stackra/app: where code goes, entries and barrels, the package rules (the server boot and
         shutdown order, request guards and the route session included) and the rules that fail the build.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0294; ADR 0295; ADR 0305; ADR 0263; ADR 0260 (decision 4); ADR 0251 (decision 3); ADR 0457;
                    ADR 0437 (decisions 4 and 8); ADR 0206 (decision 8).
-->

The app runtime: `createApp` per runtime target, the shared boot, the client contexts and the `Controller` kind.
Member at `packages/runtime/app` (`tier:lib`), in the programming model v3.1 shape (ADR 0294, 0305). Entries `.`,
`./react`, `./server`, `./worker`, `./browser`, `./native`, `./desktop` (ADR 0295 decision 8; ADR 0127 2026-10-24
note).

## Where code goes

| You are writing…                     | It goes in…                                                                                 |
| ------------------------------------ | ------------------------------------------------------------------------------------------- |
| Boot shared by every target          | `src/core/{functions,services,drivers,types}/`                                              |
| A target's `createApp` and its types | `src/<target>/{functions,types}/`                                                           |
| The `Controller` kind                | `src/server/bases/controller.base.ts`                                                       |
| The `RequestGuard` extension point   | `src/server/bases/request-guard.base.ts`                                                    |
| The edge-header guard                | `src/server/services/edge-header.guard.ts`                                                  |
| Its ports (keys, seen nonces)        | `src/contracts/ports/edge-*.port.ts`                                                        |
| Their drivers                        | `src/server/drivers/*-edge-*.driver.ts`                                                     |
| The edge signature bytes             | `src/core/functions/sign-edge-request.function.ts`                                          |
| The origin and CSRF guards           | `src/server/services/{origin,csrf}.guard.ts`                                                |
| The bearer-token guard, its claims   | `src/server/services/{bearer-token.guard,verified-token.service}.ts`                        |
| The JWT verifier, the JWKS source    | `src/core/functions/{verify-bearer-token,jwks-key-source}.function.ts`                      |
| The issuer key port and its drivers  | `src/contracts/ports/json-web-keys.port.ts`, `src/server/drivers/*-json-web-keys.driver.ts` |
| CORS, CSRF and bearer configuration  | `src/config/`, shapes in `src/core/schemas/`                                                |
| The CORS answer headers              | `src/server/functions/cors-headers.function.ts`                                             |
| The route session (loader, part)     | `src/core/{functions,constants,types}/`                                                     |
| A refusal                            | `src/<target>/errors/<name>.error.ts`                                                       |
| React contexts                       | `src/react/contexts/`                                                                       |
| A test                               | `__tests__/<name>.<kind>.test.ts(x)` beside it                                              |

## Entries and barrels

- `src/*/index.ts` are stand-in barrels until gen writes the entry barrels (STA-339); add every new public file to its
  barrel and to that entry's `index.test.ts`.
- Every target imports `.` through `#core/*`; `.` imports no target. `./browser` and `./native` mount `Contexts` from
  `#react/*`. No symbol is exported from two entries.
- `.` loads no React, React Router, Electron or React Native; each optional peer is imported only by the entry that
  needs it.

## This package

- `Module`, `Service` and `define*` do not live here (ADR 0127 2026-10-24 note); never add them back.
- Configuration is built by `bootApp` from the target's raw env and bound under the base class; never read
  `process.env` or `import.meta.env` anywhere else.
- The server `createApp` awaits `options.boot` once the container is ready and aborts its signal in `close()` after
  the drain and before `container.close()`; the bus, inbox and relay stop there. It passes the boot only that signal:
  the boot connects with its service's Encore database url (STA-1401), and the migrate and seed CLIs use
  `directDatabaseUrl()` of `@stackra/database/node` (ADR 0473), so nothing here reads `DATABASE_URL`.
- Report each unexpected error once through the `ErrorReporter`; never report a refusal. A server call's error answer
  is `answerRefusal` / `answerFailure` only (ADR 0140, STA-2048): status from `Enum.meta(ErrorKind, kind).httpStatus`,
  the envelope with the request's `correlationIdOf`, and the same id on the report; never a hand-written status or an
  error message in a body.
- The server drain is bounded by `HttpConfig.drainTimeoutSeconds` (ADR 0143 decision 3): at the deadline `drain()`
  reports one `DrainTimeoutError` (a count, never a call's data) and resolves, so `close()` still runs the shutdown
  hooks. Never wait on calls in flight without that deadline.
- Load shedding (STA-1467): every call through `handlers.run` passes the one `Bulkhead` sized by `HttpConfig`
  (`maxConcurrentCalls`, `maxQueuedCalls`, `maxQueueWaitMs`). A call it turns away is refused with
  `AppOverloadedError` before its request container exists and answered 503 by `handlers.shed`; never add a second
  limiter in an adapter, and never put the health probes behind it. A call whose transport never retries (the cron
  adapter) passes `{ shed: false }` and skips the bulkhead; never let a cron run be shed. An HTTP body is read inside
  the bulkhead, so `serveGuardedCall` bounds the read by `HttpConfig.bodyReadTimeoutMs` (408 past it); never read a
  request body without that deadline.
- No rate-limit code here: the area bucket per tenant lives in the `@stackra/actions` pipeline (`RateLimitBudget`);
  this package only forwards the verified tenant from the signed edge headers.
- The desktop hardening baseline is not configurable (ADR 0251 decision 3).
- A check every inbound server request passes is a `RequestGuard` subclass found with `getAll`; never a list of guards
  in `createApp`. `order` is a position in a fixed check sequence, never a business value.
- The edge signature bytes are fixed in `signEdgeRequest` only; the guard and the Worker both call it. Never
  re-join the fields elsewhere. A new covered field is a change to `EdgeSignatureInput`, the function and os-80 at once.
- The edge-header guard fails closed: no active key, a stale or future timestamp, a seen request id or a missing
  identity header is one `EdgeSignatureInvalidError`, with no detail. Claim the nonce only after the signature holds.
- Edge signing secrets come only from the bound `EdgeSigningKeys`; never a literal, never logged. The `env` and
  `secrets` drivers read the secret's text only through `edgeSigningKeysOf`. The `secrets` driver follows the bound
  `SecretStore`, which `bootApp` sets to the boot environment and never reloads (STA-2804); never document either
  driver as taking a rotation without a restart until the bound store reloads.
- A shared nonce store claims only through `Cache.add` (atomic set-if-absent); never a `get` then a `put`. A claim
  that cannot be made (a cache with no atomic `add`) rejects, so the check fails closed.
- Origins, methods, headers, credentials, max-age and the CSRF header and cookie are `CorsConfig` and `CsrfConfig`
  fields, never literals in a guard. Allowed origins are exact (`scheme://host[:port]`); never add a wildcard.
  `OriginGuard` and `corsHeaders` compare origins only through `isAllowedOrigin`.
- ADR 0325 rule 22 lives only in `apiCacheControl`, which the generated adapter applies to every API answer and which
  overrides a handler's header; never add a per-app switch for it (STA-1448).
- Bearer tokens are verified only by `verifyBearerToken` (Web Crypto, RS256 and ES256 only; never `none` or HS*, never
  a JWT library) with keys from the bound `JsonWebKeys`; the guard and the edge Worker share it, so it and
  `jwksKeySource` stay runtime-neutral (no `node:*`). The issuer, audience, leeway, key cache and key-set fetch timeout
  (`keysTimeout`, through `outboundFetch`; never a raw `fetch`) are `BearerConfig` fields; public paths are the guard's getter. Verified claims reach later code only through the request's
  `VerifiedToken`; never a singleton field, never a header.
- Server-check order: edge headers -100, origin -90, CSRF -80, bearer token -50; the guards fail closed with one refusal each and no
  detail. `CsrfGuard` compares a double-submit token in constant time.
- The route session is loaded per request container on the Worker and never kept on a singleton: one visitor's session
  must never reach another request. `session` and `identity` are the only `RouteServices` members this package adds.
- No parameter properties and no `#private` fields: apps typecheck this source under `erasableSyntaxOnly`.
- `/readyz` runs the given `health` plus `container.getAll(HealthIndicator)`, resolved once after boot (`create-app.function.ts`), through `readinessOf` (single-flight, cached for `READINESS_CACHE_MS`, each check capped at `HEALTH_TIMEOUT_MS`). The public body is a bare `ready` or `not_ready`: never put a dependency name or detail in it; the down names go to the `ErrorReporter` as `NotReadyError`, only when the down set changes (never once per round). The HTTP routes are gen's: the
  probe owner's `api.ts` calls `app.probe("GET", path)` for `/healthz` and `/readyz` (STA-3274); keep both paths and
  the status codes stable, since runway's verify polls `/readyz` and reads only the status.
- Trace continuation is `createApp`'s: `run` wraps each call in `Tracer.continueTrace` when a tracer is bound, and
  `guard` fills the carrier only after every guard passed. Never read `traceparent` anywhere else in this package.

## Rules that fail the build

- A package never imports an app, a service, `encore.dev`/`~encore/*`, or another package's `src/`.
- Versions are `catalog:<name>` or `workspace:*` only.
- Coverage meets the shared gate (lines/functions 80, branches 70).

## PII

| Data                    | Where                          | Handling                                                                 |
| ----------------------- | ------------------------------ | ------------------------------------------------------------------------ |
| Environment and secrets | process memory (config fields) | Read by name into configuration instances; never logged or serialised.   |
| Bridge call inputs      | Electron main process          | Passed to the bridge as they are; never logged here.                     |
| Unexpected errors       | `ErrorReporter`                | Passed as they are; the reporter driver scrubs personal data (ADR 0232). |

- `serveGuardedCall` (`./server`) is the one path of every generated HTTP adapter (STA-2577): body read once under `HttpConfig.maxBodyBytes` (413), `handlers.guard` over the exact bytes, `CallAuthenticator` (a present bad `Authorization` is 401, never anonymous), input, pipeline. Failures of a guard or the authenticator are one generic 401 or 403.
- `nodeBodyStream` (`./server`) is how a generated adapter turns Node's request body into the `Request` body `serveGuardedCall` reads: plain `data` / `end` listeners with pause / resume. Never `Readable.toWeb(req)` or `for await (… of req)` on an Encore `RawRequest`: both run Node's end-of-stream, whose cleanup calls `req.req.removeListener`, and Encore's `req` is its native request, so the service crashed on every request with a body (STA-2794).
