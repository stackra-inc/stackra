---
description: "Tasks for STA-2946: the edge signs headers only for typed routes, with replay protection"
---

# Tasks: the edge signs headers only for typed routes, with replay protection

**Input**: Design documents from `.agents/specs/sta-2946-edge-header-only-signing/`

**Prerequisites**: plan.md (required), spec.md (required)

## Phase 1: User Story 1 - An edge-signed typed write runs (Priority: P1)

**Goal**: the header-only bytes, the Worker's second signature and the guard's typed branch.

**Independent Test**: `sign-edge-headers.function.test.ts`, `edge-header.guard.test.ts`, `handle-request.test.ts`.

- [x] T001 [US1] Test first and add signEdgeHeaders in `packages/runtime/app/src/core/functions/sign-edge-headers.function.ts`, `packages/runtime/app/src/core/functions/hmac-base64url.function.ts`, `packages/runtime/app/src/core/functions/sign-edge-request.function.ts`, `packages/runtime/app/src/contracts/types/edge-header-signature-input.type.ts`, `packages/runtime/app/src/contracts/enums/edge-header.enum.ts`, `packages/runtime/app/src/contracts/index.ts` and `packages/runtime/app/src/core/index.ts` — covers: FR-001, FR-002, P-001, AC-002 — route: package
- [x] T002 [US1] Test first and check a typed call by it in `packages/runtime/app/src/server/constants/typed-edge-requests.constant.ts`, `packages/runtime/app/src/server/functions/serve-typed-call.function.ts` and `packages/runtime/app/src/server/services/edge-header.guard.ts` — covers: FR-003, FR-004, FR-006, P-003, P-005, AC-001 — route: package — deps: T001
- [x] T003 [US1] Test first and sign typed routes in the Worker behind the setting in `workers/edge/src/settings/read-settings.ts`, `workers/edge/src/interfaces/edge-settings.interface.ts`, `workers/edge/src/http/signed-headers.ts` and `workers/edge/src/http/handle-request.ts` — covers: FR-007, P-004, AC-001, AC-006 — route: package — deps: T001

## Phase 2: User Story 2 and 3 - Refusals; raw mode unchanged (Priority: P1)

- [x] T004 [US2] Forged, replayed, stale and host-less cases, and raw mode's body-only check, in `packages/runtime/app/src/server/services/__tests__/edge-header.guard.test.ts` and `packages/runtime/app/src/server/functions/__tests__/serve-typed-call.function.test.ts` — covers: FR-004, FR-005, FR-006, P-002, P-003, AC-002, AC-003, AC-004, AC-005 — route: tests — deps: T002

## Phase 3: Polish

- [x] T005 Docs and the changeset in `apps/docs/src/docs/adr/0437-the-edge-worker-its-kv-copy-and-the-server-checks.mdx`, `apps/docs/src/docs/adr/0237-generated-api-gateway-in-four-layers.mdx`, `packages/runtime/app/README.md`, `workers/edge/README.md` and `.changeset/edge-header-only-typed-signing.md`; typecheck and the new tests; the Encore proof on box 2 — covers: SC-001, SC-002, SC-003, SC-004, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006 — route: verify-fix — deps: T003, T004
