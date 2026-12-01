---
description: "Tasks for STA-2934: typed Encore endpoints behind the app's own auth handler (opt-in)"
---

# Tasks: typed Encore endpoints behind the app's own auth handler (opt-in)

**Input**: Design documents from `.agents/specs/sta-2934-typed-encore-endpoints/`

**Prerequisites**: plan.md (required), spec.md (required)

## Phase 1: User Story 1 - An existing Encore app keeps its auth handler (Priority: P1)

**Goal**: the section, the typed call's checks and the generated bridge.

**Independent Test**: `serveTypedCall` unit tests; `readMemberFacts` and `emitEncoreHttp` tests.

- [x] T001 [US1] Add the encore.endpoints section in `packages/foundation/contracts/src/core/enums/encore-endpoint-mode.enum.ts`, `packages/foundation/contracts/src/core/types/encore-endpoints-definition.type.ts`, `packages/foundation/contracts/src/core/types/service-definition.type.ts`, `packages/foundation/contracts/src/core/index.ts` and `packages/foundation/contracts/stackra.manifest.json`, with `packages/foundation/contracts/src/core/enums/__tests__/encore-endpoint-mode.enum.test.ts` — covers: FR-001, P-006, AC-001 — route: package
- [x] T002 [US1] Test first: `packages/runtime/app/src/server/functions/__tests__/serve-typed-call.function.test.ts` — covers: FR-007, FR-008, P-001, P-002, P-003, AC-002, AC-003, AC-004 — route: tests
- [x] T003 [US1] Add serveTypedCall and its error codes in `packages/runtime/app/src/server/functions/serve-typed-call.function.ts`, `packages/runtime/app/src/server/constants/encore-error-codes.constant.ts`, `packages/runtime/app/src/server/types/typed-call-answer.type.ts`, `packages/runtime/app/src/server/types/typed-call-options.type.ts` and `packages/runtime/app/src/server/index.ts` — covers: FR-007, FR-008, P-001, P-002, P-003, AC-002, AC-003, AC-004 — route: package — deps: T002
- [x] T004 [US1] Read the section in `packages/developer/gen/src/node/functions/read-member-facts.function.ts`, `packages/developer/gen/src/node/functions/discover-member.function.ts`, `packages/developer/gen/src/node/types/member-facts.type.ts` and `packages/developer/gen/src/core/types/member-ir.type.ts`, with their tests — covers: FR-001, P-006, AC-001 — route: package — deps: T001
- [x] T005 [US1] Write answerTyped in `packages/developer/gen/src/core/functions/encore-typed-bridge.function.ts` and add it in `packages/developer/gen/src/core/functions/emit-encore-http.function.ts`, with its tests — covers: FR-006, FR-009, P-001, P-005, AC-001 — route: package — deps: T003, T004

## Phase 2: User Story 2 - The generated client stays the same (Priority: P1)

**Goal**: typed endpoints from the manifest's schemas.

**Independent Test**: `emit-encore-api.function.test.ts`, `encore-wire-types.function.test.ts`, the goldens, the parity
script.

- [x] T006 [US2] Test first: `packages/developer/gen/src/core/functions/__tests__/encore-wire-types.function.test.ts`, `packages/developer/gen/src/core/functions/__tests__/schema-key-of.function.test.ts` and the typed cases of `packages/developer/gen/src/core/functions/__tests__/emit-encore-api.function.test.ts` — covers: FR-002, FR-003, FR-004, FR-005, P-004, P-007, P-008, AC-001, AC-006 — route: tests
- [x] T007 [US2] Add the wire types and the typed branch of the emitter in `packages/developer/gen/src/core/functions/encore-wire-types.function.ts`, `packages/developer/gen/src/core/functions/schema-key-of.function.ts`, `packages/developer/gen/src/core/functions/encore-schemas-of.function.ts`, `packages/developer/gen/src/core/functions/encore-adapter-targets.function.ts`, `packages/developer/gen/src/core/functions/emit-encore-api.function.ts`, `packages/developer/gen/src/core/types/encore-adapter-targets.type.ts`, `packages/developer/gen/src/core/types/encore-wire-types.type.ts` and `packages/developer/gen/src/core/index.ts` — covers: FR-002, FR-003, FR-004, FR-005, P-004, P-007, P-008, AC-001, AC-006 — route: package — deps: T006
- [x] T008 [US2] Add the golden `packages/developer/gen/__golden__/typed-endpoints/`, listed in `packages/developer/gen/__golden__/README.md` and run by `packages/developer/gen/src/node/__tests__/golden.test.ts`, and run the parity script on box 2 — covers: FR-011, P-010, AC-005, SC-005 — route: tests — deps: T007

## Phase 3: User Story 3 - Gen refuses what a typed endpoint cannot carry (Priority: P2)

- [x] T009 [US3] Test first and add checkEncoreEndpoints in `packages/developer/gen/src/core/functions/check-encore-endpoints.function.ts`, called from `packages/developer/gen/src/core/functions/generate-member.function.ts` — covers: FR-010, FR-012, P-009, AC-008 — route: package — deps: T007
- [x] T011 [US3] Accept and keep Encore's path in `packages/developer/repo-checks/src/node/constants/encore-gen-paths.constant.ts`, `packages/developer/repo-checks/src/node/functions/check-encore-service.function.ts`, `packages/developer/repo-checks/src/node/index.ts` and `packages/developer/cli/src/node/encore/functions/prepare-encore-service.function.ts`, with their tests — covers: FR-012, P-009, AC-009 — route: package — deps: T009

## Phase 4: User Story 4 - A typed answer is never cached as shared data (Priority: P1)

- [x] T012 [US4] Send Cache-Control on every typed answer: the answer type in `packages/developer/gen/src/core/functions/emit-encore-api.function.ts`, the field set in `packages/developer/gen/src/core/functions/encore-typed-bridge.function.ts`, the value in `packages/runtime/app/src/server/functions/serve-typed-call.function.ts` and `packages/runtime/app/src/server/types/typed-call-answer.type.ts`, the reserved field in `packages/developer/gen/src/core/functions/check-encore-endpoints.function.ts`, with their tests and the golden — covers: FR-013, FR-010, P-011, P-009, AC-007, AC-008, SC-006 — route: package — deps: T005, T007, T009

## Phase 5: Adversarial verify fixes (M1, L5, L4)

- [x] T013 [US5] Refuse an API key in typed mode: `packages/runtime/app/src/server/constants/typed-key-fields.constant.ts`, `packages/runtime/app/src/server/functions/serve-typed-call.function.ts`, `packages/runtime/app/src/server/types/typed-call-options.type.ts` and `packages/runtime/app/src/server/index.ts`; the auth data and `keyFields` handed over in `packages/developer/gen/src/core/functions/encore-typed-bridge.function.ts`; `keyFields` checked in `packages/developer/gen/src/core/functions/check-encore-endpoints.function.ts` and declared in `packages/foundation/contracts/src/core/types/encore-endpoints-definition.type.ts`; with their tests and the golden — covers: FR-014, P-012, AC-010 — route: package — deps: T005, T009
- [x] T014 [US3] Read the tsconfig as JSONC: `packages/developer/gen/src/core/functions/parse-jsonc.function.ts` and `packages/developer/gen/src/node/functions/read-member-facts.function.ts`, with their tests — covers: FR-012, P-013, AC-011 — route: package — deps: T009

## Phase 6: Polish

- [x] T010 Docs, ADR note and changesets in `apps/docs/src/docs/adr/0237-generated-api-gateway-in-four-layers.mdx`, `packages/developer/gen/README.md`, `packages/runtime/app/README.md` and `packages/developer/gen/__golden__/README.md`; run the tests, typecheck, oxlint and oxfmt of the touched packages; the Encore runtime proof on box 2 — covers: SC-001, SC-002, SC-003, SC-004, SC-005, SC-006, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011 — route: verify-fix — deps: T009, T012, T013, T014
