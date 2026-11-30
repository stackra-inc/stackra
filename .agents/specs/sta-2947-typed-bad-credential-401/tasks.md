---
description: "Tasks for STA-2947: typed endpoints answer 401 to a presented credential that verified nobody, as raw mode"
---

# Tasks: typed endpoints answer 401 to a presented credential that verified nobody, as raw mode

**Input**: Design documents from `.agents/specs/sta-2947-typed-bad-credential-401/`

**Prerequisites**: plan.md (required), spec.md (required)

## Phase 1: User Story 1 - A bad credential is refused, never run as anonymous (Priority: P1)

**Goal**: the typed call refuses a presented credential that verified nobody.

**Independent Test**: `serve-typed-call.function.test.ts`.

- [x] T001 [US1] Test first: `packages/runtime/app/src/server/functions/__tests__/serve-typed-call.function.test.ts` — covers: FR-001, FR-002, FR-003, P-001, P-002, AC-001, AC-002, AC-003 — route: tests
- [x] T002 [US1] Refuse it in `packages/runtime/app/src/server/functions/serve-typed-call.function.ts` and name the read in `packages/runtime/app/src/server/types/typed-call-options.type.ts` — covers: FR-001, FR-002, FR-003, P-001, P-002, AC-001, AC-002, AC-003 — route: package — deps: T001

## Phase 2: Polish

- [x] T003 README row and changeset in `packages/runtime/app/README.md` and `.changeset/typed-bad-credential-401-app.md`; run the tests, typecheck, oxlint and oxfmt of the touched package — covers: SC-001, AC-001, AC-002, AC-003 — route: verify-fix — deps: T002
