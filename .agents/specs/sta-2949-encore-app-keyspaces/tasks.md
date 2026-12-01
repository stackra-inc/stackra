---
description: "Tasks for STA-2949: keep an app's own Encore keyspaces beside the generated cache"
---

# Tasks: Keep an app's own Encore keyspaces beside the generated cache

**Input**: Design documents from `.agents/specs/sta-2949-encore-app-keyspaces/`

**Prerequisites**: plan.md (required), spec.md (required)

## Phase 1: User Story 1 - A converted service keeps the app's own keyspaces (Priority: P1)

**Goal**: gen records and locks the app's keyspaces and writes no Encore code for them.

**Independent Test**: `encore-resources-of.function.test.ts`, `check-encore-name-lock.function.test.ts`.

- [x] T001 [US1] `EncoreAppKeyspace`, `EncoreNames.keyspaces` and `EncoreResource.cluster` in `packages/foundation/contracts/src/core/types/encore-app-keyspace.type.ts`, `packages/foundation/contracts/src/core/types/encore-names.type.ts`, `packages/foundation/contracts/src/core/types/encore-resource.type.ts` and `packages/foundation/contracts/src/core/index.ts` — covers: FR-001, P-001, AC-002 — route: package
- [x] T002 [US1] App keyspace rows, refusals and per-cluster collisions in `packages/developer/gen/src/core/functions/encore-resources-of.function.ts` and `packages/developer/gen/src/core/constants/encore-name-rules.constant.ts`, tests in `packages/developer/gen/src/core/functions/__tests__/encore-resources-of.function.test.ts` — covers: FR-001, FR-002, P-001, P-002, AC-002, AC-003, AC-004 — route: package — deps: T001
- [x] T003 [US1] The adopt fix in `packages/developer/gen/src/core/functions/check-encore-name-lock.function.ts`, tests in `packages/developer/gen/src/core/functions/__tests__/check-encore-name-lock.function.test.ts` — covers: FR-003, P-003, AC-005 — route: package — deps: T002

## Phase 2: User Story 2 - Two members in one process keep their own cache (Priority: P1)

**Goal**: one Encore cache slot per member.

**Independent Test**: `encore-cache.driver.test.ts`.

- [x] T004 [US2] One slot per member in `packages/runtime/cache/src/node/functions/provide-encore-cache.function.ts`, `packages/runtime/cache/src/node/constants/encore-cache.constant.ts` and `packages/runtime/cache/src/node/drivers/encore-cache.driver.ts`; `cache.encore.member` in `packages/runtime/cache/src/core/schemas/cache-options.schema.ts` and `packages/runtime/cache/src/core/constants/cache-config-schema.constant.ts`; tests in `packages/runtime/cache/src/node/drivers/__tests__/encore-cache.driver.test.ts`, `packages/runtime/cache/src/core/schemas/__tests__/cache-options.schema.test.ts` and `packages/runtime/cache/src/contracts/ports/__tests__/cache-namespace.conformance.test.ts` — covers: FR-004, P-004, AC-006, AC-007 — route: package
- [x] T005 [US2] The member key in `packages/developer/gen/src/core/functions/emit-encore-cache.function.ts`, tests in `packages/developer/gen/src/core/functions/__tests__/emit-encore-cache.function.test.ts` and the goldens `packages/developer/gen/__golden__/encore-resources/expected/services/shop/stackra-encore/shop/cache.ts.golden`, `packages/developer/gen/__golden__/encore-shared-cluster/expected/services/billing/stackra-encore/billing/cache.ts.golden` and `packages/developer/gen/__golden__/encore-shared-cluster/expected/services/shop/stackra-encore/shop/cache.ts.golden` — covers: FR-005, P-005, AC-008 — route: package — deps: T004

## Phase 3: Polish

- [x] T006 Docs and the changeset in `packages/developer/gen/README.md`, `packages/developer/gen/AGENTS.md`, `packages/runtime/cache/README.md`, `packages/runtime/cache/AGENTS.md` and `.changeset/encore-app-keyspaces.md`; the Encore parse proof on box 2 — covers: AC-001 — route: verify-fix — deps: T003, T005
