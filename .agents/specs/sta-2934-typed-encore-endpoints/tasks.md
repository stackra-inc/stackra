---
description: "Tasks for STA-2934: typed Encore endpoints behind the app's own auth handler (opt-in)"
---

# Tasks: typed Encore endpoints behind the app's own auth handler (opt-in)

**Input**: Design documents from `.agents/specs/sta-2934-typed-encore-endpoints/`

**Prerequisites**: plan.md (required), spec.md (required)

## Phase 1: User Story 1 - An existing Encore app keeps its auth handler (Priority: P1)

**Goal**: the section, the typed call's checks and the generated bridge.

**Independent Test**: `serveTypedCall` unit tests; `readMemberFacts` and `emitEncoreHttp` tests.

- [x] T001 [US1] Add `EncoreEndpointMode` and `EncoreEndpointsDefinition` and `ServiceDefinition.encore` in `packages/foundation/contracts/src/core/` with `enums/__tests__/encore-endpoint-mode.enum.test.ts` — covers: FR-001 — route: package
- [x] T002 [US1] Test first: `packages/runtime/app/src/server/functions/__tests__/serve-typed-call.function.test.ts` — covers: FR-007, FR-008, P-001, P-002, P-003, AC-002, AC-003, AC-004 — route: tests
- [x] T003 [US1] Add `serveTypedCall` and `ENCORE_ERROR_CODES` in `packages/runtime/app/src/server/` — covers: FR-007, FR-008, P-001, P-002, P-003, AC-002, AC-003, AC-004 — route: package — deps: T002
- [x] T004 [US1] Read the section in `packages/developer/gen/src/node/functions/read-member-facts.function.ts` and `discover-member.function.ts`, with `read-member-facts.function.test.ts` — covers: FR-001 — route: package — deps: T001
- [x] T005 [US1] Write `answerTyped` in `packages/developer/gen/src/core/functions/encore-typed-bridge.function.ts` and add it in `emit-encore-http.function.ts`, with `emit-encore-http.function.test.ts` — covers: FR-006, FR-009, P-005 — route: package — deps: T003, T004

## Phase 2: User Story 2 - The generated client stays the same (Priority: P1)

**Goal**: typed endpoints from the manifest's schemas.

**Independent Test**: `emit-encore-api.function.test.ts`, `encore-wire-types.function.test.ts`, the goldens, the parity
script.

- [x] T006 [US2] Test first: `encore-wire-types.function.test.ts`, `schema-key-of.function.test.ts` and the typed cases of `emit-encore-api.function.test.ts` in `packages/developer/gen/src/core/functions/__tests__/` — covers: FR-002, FR-003, FR-004, FR-005, P-004, AC-001, AC-006 — route: tests
- [x] T007 [US2] Add `encoreWireTypes`, `schemaKeyOf`, `encoreSchemasOf`, `encoreAdapterTargets` and the typed branch of `emitEncoreApi` in `packages/developer/gen/src/core/functions/` — covers: FR-002, FR-003, FR-004, FR-005, P-004, AC-001, AC-006 — route: package — deps: T006
- [x] T008 [US2] Add the `typed-endpoints` golden in `packages/developer/gen/__golden__/` and run the parity script on box 2 — covers: FR-011, AC-005, SC-005 — route: tests — deps: T007

## Phase 3: User Story 3 - Gen refuses what a typed endpoint cannot carry (Priority: P2)

- [x] T009 [US3] Test first and add `checkEncoreEndpoints` in `packages/developer/gen/src/core/functions/check-encore-endpoints.function.ts`, called from `generate-member.function.ts` — covers: FR-010, FR-012 — route: package — deps: T007
- [x] T011 [US3] Accept and keep Encore's `~encore/*` path: `ENCORE_GEN_PATHS` in `packages/developer/repo-checks/src/node/constants/encore-gen-paths.constant.ts`, `check-encore-service.function.ts` and `packages/developer/cli/src/node/encore/functions/prepare-encore-service.function.ts`, with their tests — covers: FR-012 — route: package — deps: T009

## Phase 4: Polish

- [x] T010 Docs, ADR 0237 note and changesets; run the tests, typecheck, oxlint and oxfmt of the three packages; the Encore runtime proof on box 2 — covers: SC-001, SC-002, SC-003, SC-004, SC-005, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006 — route: verify-fix — deps: T009
