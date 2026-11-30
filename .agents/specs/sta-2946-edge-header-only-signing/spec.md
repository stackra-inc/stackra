# Feature Specification: the edge signs headers only for typed routes, with replay protection

**Feature Branch**: `figentra/sta-2946-edge-header-signing`

**Created**: 2026-11-30

**Status**: Implementing <!-- Draft → Clarified → Planned → Tasked → Implementing → Done, or Abandoned / Superseded (OR12). spec-gate refuses a status ahead of its artifacts; append every change to Status history -->

**Tier**: feature

**Approver**: leader

**Linear**: STA-2946

**Linear project**: none

**Clarifications status**: complete

**Analyze**: —

**Input**: the STA-2934 adversarial verify (finding I3). The edge Worker's signature covers the request body. A typed
Encore endpoint parses the body before any guard runs, so its guards see none, and every edge-signed typed POST is
refused with 401. That blocks Academorix from adopting typed writes. The CTO ruled on 30 November: for typed routes the
edge signs headers only (method, path, host, the tenant hint, a timestamp and a nonce) with replay protection (a nonce
store and a time window); raw mode keeps body signing; TLS protects the body between the edge and the origin.

### Sources

- FR-001, FR-002: `packages/runtime/app/src/core/functions/sign-edge-request.function.ts` (the body signature),
  ADR 0437 (decision 4), the CTO ruling on STA-2946 (2026-11-30)
- FR-003 to FR-006: `packages/runtime/app/src/server/services/edge-header.guard.ts` (the check, the nonce store and the
  age window), `packages/runtime/app/src/server/functions/serve-typed-call.function.ts` (the typed call), ADR 0437
  (decision 8; note of 2026-11-09), ADR 0237 (STA-2934 note)
- FR-007: `workers/edge/src/settings/read-settings.ts`, `workers/edge/src/http/signed-headers.ts`, the owner's rule that a
  HIGH change lands off by default

## Impact _(mandatory, answer every line before /flow-clarify completes)_

- **Apps touched**: apps/docs (an ADR 0437 note and one sentence of the ADR 0237 typed-mode note)
- **Services touched**: none
- **Packages touched**: packages/runtime/app (`signEdgeHeaders` on `.`, `EdgeHeaderSignatureInput` and two
  `EdgeHeader` names on `./contracts`, `EdgeHeaderGuard`, `serveTypedCall`), workers/edge (private: the
  `EDGE_SIGN_TYPED_HEADERS` setting and the second signature)
- **Public contract change**: additive. `@stackra/app` exports `signEdgeHeaders`; `@stackra/app/contracts` exports
  `EdgeHeaderSignatureInput` and adds `EdgeHeader.Host` (`x-figentra-host`) and `EdgeHeader.HeaderSignature`
  (`x-figentra-header-signature`). `signEdgeRequest`'s bytes are unchanged.
- **Cross-service events**: none
- **Tenancy and data**: the tenant hint (`x-figentra-tenant`) is covered by the header-only signature exactly as by the
  body signature, and is trusted only after it verifies; a typed call's tenant check (the edge-signed tenant wins over a
  different one, 403) is unchanged.
- **Security and privacy**: HIGH (signing). The header-only signature does not cover the body; TLS protects it between
  the edge and the origin (CTO ruling). It is accepted only for a request `serveTypedCall` marked, never by a header, so
  raw mode is checked by the body signature only. It shares the request id (nonce), the timestamp, the keys and the age
  window with the body signature, so a replay or a stale request is refused the same way. A fixed first-line label keeps
  a header-only MAC from ever equalling a body MAC. Off by default: the Worker sends it only with
  `EDGE_SIGN_TYPED_HEADERS=true`.
- **Secrets**: none (the same `EDGE_SIGNING_SECRET` / `STACKRA_EDGE_SIGNING_KEYS`)
- **ADR needed**: yes, a note on ADR 0437 (Proposed), written on this branch
- **New dependencies**: none
- **Deploy modes**: same in all three
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: none
- **Docs to update**: ADR 0437 (note of 2026-11-30), ADR 0237 (typed-mode note), `packages/runtime/app/README.md` (the
  signed edge headers), `workers/edge/README.md` (settings and step 4), a changeset for `@stackra/app`
- **Lane**: full (a security boundary)
- **Change risk**: R3 (the edge signature a typed service accepts; raw mode unchanged; off by default)

## Glossary _(full lane)_

- **Body signature**: `x-figentra-signature`, `signEdgeRequest` over the identity headers, request id, timestamp,
  method, path and the SHA-256 of the body.
- **Header-only signature**: `x-figentra-header-signature`, `signEdgeHeaders` over the label, the identity headers, the
  host, the same request id and timestamp, the method and the path; no body.
- **Typed call**: a request `serveTypedCall` runs the guards over (a generated typed Encore endpoint, STA-2934).

## User Scenarios & Testing _(mandatory)_

### User Story 1 - An edge-signed typed write runs (Priority: P1)

An app that serves typed Encore endpoints behind the edge Worker accepts a signed-in POST the Worker forwarded.

**Independent Test**: `edge-header.guard.test.ts`, `serve-typed-call.function.test.ts`, `handle-request.test.ts`; the
real Encore proof on box 2.

**Acceptance Scenarios**:

1. **Given** typed-route signing on, **When** the Worker forwards a POST with a body to a typed endpoint, **Then** the
   guard verifies the header-only signature and the call runs in the signed tenant.
2. **Given** typed-route signing off, **When** the same POST arrives, **Then** it is refused with the generic 401, as
   before.

### User Story 2 - A forged, replayed or stale typed request is refused (Priority: P1)

**Acceptance Scenarios**:

1. **Given** a header-only signature under an unknown key, or over another host, path, method or tenant, **Then** 401.
2. **Given** a request id already claimed (on one instance or across a shared cache store), **Then** 401.
3. **Given** a timestamp outside the window either side, **Then** 401; on the window's edge it is accepted.
4. **Given** a header-only signature without `x-figentra-host`, **Then** 401.

### User Story 3 - Raw mode is unchanged (Priority: P1)

**Acceptance Scenarios**:

1. **Given** a raw request with a valid header-only signature and a wrong or missing body signature, **Then** 401.

### Edge Cases

- **EC-01**: A typed request the Worker signed with only the body signature falls back to it, which fails for any body.
- **EC-02**: The Worker uses one request id and one timestamp for both signatures, so the nonce is claimed once,
  whichever is checked.
- **EC-03**: The host is lower-cased on both sides.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: `signEdgeHeaders(input, secret)` SHALL be the base64url HMAC-SHA256 of the label `stackra-edge-headers-v1`
  and scope (empty on a platform host), product, surface, realm, host (lower case), request id, timestamp, method
  (upper case) and path with query, joined by newlines.
- **FR-002**: `signEdgeRequest` SHALL sign the same bytes as before.
- **FR-003**: `serveTypedCall` SHALL mark its request as typed (`TYPED_EDGE_REQUESTS`) before the guards run.
- **FR-004**: WHEN a typed request carries `x-figentra-header-signature` THE guard SHALL verify it, require
  `x-figentra-host`, apply the same keys, age window and nonce claim, and record the signed tenant.
- **FR-005**: WHEN a request is not typed THE guard SHALL check the body signature only.
- **FR-006**: EVERY failure SHALL be the one `EdgeSignatureInvalidError` (401).
- **FR-007**: THE Worker SHALL send `x-figentra-host` and the header-only signature only when `EDGE_SIGN_TYPED_HEADERS`
  is `true`; unset is off and any other value fails the settings read.

## Acceptance criteria _(mandatory for a tiered spec, ADR 0502)_

- **AC-001**: WHEN typed-route signing is on THE Worker's typed POST SHALL pass the API guard without its body.
- **AC-002**: WHEN a header-only signature is forged (key, host, path, method, tenant) THE request SHALL be refused 401.
- **AC-003**: WHEN a typed request is replayed THE request SHALL be refused 401 and never run.
- **AC-004**: WHEN a typed request is stale or from the future THE request SHALL be refused 401.
- **AC-005**: WHEN a raw request carries only a valid header-only signature THE request SHALL be refused 401.
- **AC-006**: WHEN typed-route signing is off THE Worker SHALL send neither header.

## Success Criteria _(mandatory)_

- **SC-001**: `sign-edge-headers.function.test.ts` proves FR-001 and FR-002 — verified by: unit
- **SC-002**: `edge-header.guard.test.ts` and `serve-typed-call.function.test.ts` prove FR-003 to FR-006 and fail
  without the typed mark or the header-only branch — verified by: unit
- **SC-003**: `handle-request.test.ts` and `read-settings.test.ts` prove FR-007 — verified by: unit
- **SC-004**: on box 2, a real Encore app answers a signed typed POST 200 and refuses its replay, a forged and a stale
  one 401 — verified by: manual (proof log)

## Compatibility and migration

- Nothing changes until `EDGE_SIGN_TYPED_HEADERS=true` is set on the Worker. Raw services ignore the new headers. An
  API on an older `@stackra/app` ignores them too (they are stripped from client input by the Worker either way).

## Risks

- **R-1**: The body of a typed request is not signed; a party between the edge and the origin could change it. TLS on
  that hop is the control (CTO ruling); decision 5's origin lock still applies.
- **R-2**: A Worker with the flag on sends the header-only signature on raw routes too (it cannot tell them apart); the
  guard gives it no weight there.

## Out of scope

- Per-route signing in the Worker (it does not know which routes are typed).

## Assumptions

- The edge-to-origin hop is TLS.

## Open questions

None.

## Amendments

None.

## Status history

- 2026-11-30 · — → Draft · Claude (STA-2946 session) · created from the branch's diff
- 2026-11-30 · Draft → Clarified · Claude (STA-2946 session) · clarifications complete (CTO ruling of 2026-11-30)
- 2026-11-30 · Clarified → Planned · Claude (STA-2946 session) · plan.md — Approved by Abdelrhman Kouta (owner) 2026-11-30
- 2026-11-30 · Planned → Tasked · Claude (STA-2946 session) · tasks.md
- 2026-11-30 · Tasked → Implementing · Claude (STA-2946 session) · T001 to T005 on the branch
