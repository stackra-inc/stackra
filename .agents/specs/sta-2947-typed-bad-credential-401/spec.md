# Feature Specification: typed endpoints answer 401 to a presented credential that verified nobody, as raw mode

**Feature Branch**: `figentra/sta-2947-typed-bad-credential-401`

**Created**: 2026-11-30

**Status**: Implementing <!-- Draft → Clarified → Planned → Tasked → Implementing → Done, or Abandoned / Superseded (OR12). spec-gate refuses a status ahead of its artifacts; append every change to Status history -->

**Tier**: feature

**Approver**: leader

**Linear**: STA-2947

**Linear project**: none

**Clarifications status**: complete

**Analyze**: —

**Input**: the adversarial verify of PR #1210 (STA-2934, finding L1). On a typed endpoint that lists the anonymous
actor (`auth: false` to Encore), a credential that is present but invalid or revoked runs the call as a new anonymous
visitor. Encore's gateway does this by design: when the app's auth handler throws `APIError.unauthenticated`, the
request is treated "exactly as if there was no authentication parameters", so `getAuthData()` is null. The raw mode
(`serveGuardedCall`) verifies every `Authorization` or `Stackra-On-Behalf-Of` header it sees and answers 401 when it
does not verify; it never downgrades a presented credential to anonymous. The typed mode must match before Academorix
opts in. Built on the STA-2934 branch (PR #1210); typed mode stays opt-in.

### Sources

- FR-001, FR-002: `packages/runtime/app/src/server/functions/serve-guarded-call.function.ts` (the raw mode: an
  `Authorization` or `Stackra-On-Behalf-Of` header is authenticated, a failure is the generic 401),
  `packages/runtime/app/src/server/services/call-authenticator.service.ts` ("Never Anonymous"), Encore's
  "Understanding the Authentication Process" (`/docs/ts/develop/auth`: an `Unauthenticated` auth handler leaves the
  request unauthenticated and an `auth: false` endpoint still runs), Linear STA-2947 (Done when)
- FR-003: `packages/developer/gen/src/core/functions/encore-typed-bridge.function.ts` (`answerTyped` maps auth data
  through the host's actor function, which can answer undefined)

## Impact _(mandatory, answer every line before /flow-clarify completes)_

- **Apps touched**: none
- **Services touched**: none (only a service in typed mode is affected; typed mode is opt-in)
- **Packages touched**: packages/runtime/app (`serveTypedCall`; the `authData` doc of `TypedCallOptions`)
- **Public contract change**: behaviour only, stricter. No exported name or type shape changes. `serveTypedCall` now
  answers the generic 401 (`request_refused`) where it ran an anonymous-allowing call as a new visitor although the
  call presented a credential.
- **Cross-service events**: none
- **Tenancy and data**: no change to where the tenant comes from; a refused call never reaches the pipeline.
- **Security and privacy**: HIGH (authentication path). Fail closed: a credential that verified nobody is refused, as
  in raw mode, so a revoked session never reads anonymous data under a credential the caller believes is live, and
  typed and raw answers agree. Behind the typed-mode opt-in (`encore.endpoints.mode: Typed`, off by default).
- **Secrets**: none
- **ADR needed**: no (implements ADR 0237's STA-2934 note: typed mode keeps raw mode's authentication rules)
- **New dependencies**: none
- **Deploy modes**: same in all three
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: none
- **Docs to update**: `packages/runtime/app/README.md` (the `serveTypedCall` row), a changeset for `@stackra/app`
- **Lane**: full (a security boundary)
- **Change risk**: R2 (stricter refusal on an opt-in path; raw mode unchanged)

## Glossary _(full lane)_

- **Presented credential**: an `Authorization` or `Stackra-On-Behalf-Of` header on the request (the headers the raw
  mode verifies), or any auth data the app's auth handler returned.
- **Signed-in actor**: a verified actor that is not anonymous.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - A bad credential is refused, never run as anonymous (Priority: P1)

A caller with a revoked or forged bearer calls a typed endpoint that lists the anonymous actor. Encore's gateway drops
the credential after the app's auth handler rejects it; the call is refused 401, as the raw endpoint answers.

**Independent Test**: `serve-typed-call.function.test.ts`.

**Acceptance Scenarios**:

1. **Given** an anonymous-allowing typed call with `Authorization: Bearer <bad>` and no auth data, **When** it runs,
   **Then** it answers the generic 401 and never reaches the pipeline.
2. **Given** a `Stackra-On-Behalf-Of` header and no auth data, **Then** the generic 401.
3. **Given** auth data that the host's actor function maps to undefined, or to an anonymous actor, **Then** the generic 401.
4. **Given** no credential header and no auth data (a consent cookie only), **Then** the call runs as a new anonymous
   visitor, as before.

### Edge Cases

- **EC-01**: `credentials: "ignore"` still drops everything: such a call runs anonymous whatever it carried, as in raw
  mode.
- **EC-02**: A cookie alone is not a presented credential (the raw mode reads none); a host whose handler reads a
  session cookie and accepts it returns auth data, which counts.
- **EC-03**: A guard refusal and an API key refusal keep their order and answers (guards first, then 403 for a key).

## Requirements _(mandatory)_

- **FR-001**: WHEN a typed call that does not declare `credentials: "ignore"` carries an `Authorization` or
  `Stackra-On-Behalf-Of` header and has no signed-in actor, `serveTypedCall` SHALL answer the generic 401 and SHALL NOT
  run the call, even where the call lists the anonymous actor.
- **FR-002**: WHEN a typed call has auth data (neither undefined nor null) and no signed-in actor, `serveTypedCall`
  SHALL answer the generic 401 and SHALL NOT run the call.
- **FR-003**: WHEN a typed call presents no credential, an anonymous-allowing call SHALL still run as a new anonymous
  visitor in the edge-signed tenant or none.

## Acceptance criteria _(mandatory for a tiered spec, ADR 0502)_

- **AC-001**: WHEN an anonymous-allowing typed call carries a bad bearer that Encore dropped THE answer SHALL be the
  generic 401 and the call SHALL NOT run.
- **AC-002**: WHEN the host's actor function answers undefined or an anonymous actor for present auth data THE answer SHALL be the generic 401 and the call SHALL NOT run.
- **AC-003**: WHEN an anonymous-allowing typed call presents no credential THE call SHALL run as a new anonymous visitor.

## Success Criteria _(mandatory)_

- **SC-001**: `serve-typed-call.function.test.ts` proves FR-001 to FR-003; its four new refusal tests fail without the
  change (revert check logged) — verified by: unit

## Compatibility and migration

- Raw mode is unchanged. A typed service's anonymous endpoints now refuse a caller whose credential the app's auth
  handler rejects; such a caller drops the credential to call anonymously, as with a raw endpoint.

## Risks

- **R-1**: A client that keeps sending an expired bearer to a public typed endpoint now gets 401 where it got data; this
  is the raw behaviour and the signal to refresh.

## Out of scope

- Cookie-only sessions that the host's handler rejects: Encore gives the endpoint no trace of a rejected cookie, and the
  raw mode reads no cookie either.

## Assumptions

- Encore's `currentRequest().headers` carries the request's `Authorization` and `Stackra-On-Behalf-Of` headers, which
  `answerTyped` copies into the request `serveTypedCall` reads.

## Open questions

None.

## Amendments

None.

## Status history

- 2026-11-30 · — → Draft · Claude (STA-2947 session) · created from the branch's diff
- 2026-11-30 · Draft → Clarified · Claude (STA-2947 session) · clarifications complete
- 2026-11-30 · Clarified → Planned · Claude (STA-2947 session) · plan.md — Approved by Abdelrhman Kouta (owner) 2026-11-30
- 2026-11-30 · Planned → Tasked · Claude (STA-2947 session) · tasks.md
- 2026-11-30 · Tasked → Implementing · Claude (STA-2947 session) · T001 to T003 on the branch
