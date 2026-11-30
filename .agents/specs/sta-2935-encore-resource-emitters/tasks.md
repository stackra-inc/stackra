---
description: "Tasks for STA-2935: Encore emitters for the cache, secrets and buckets"
---

# Tasks: Encore emitters for the cache, secrets and buckets

**Input**: Design documents from `.agents/specs/sta-2935-encore-resource-emitters/`

**Prerequisites**: plan.md, spec.md

## Phase 1: Contracts

- [x] T001 `EncoreNames.cluster` and `EncoreNames.secrets`, the new kinds in `packages/foundation/contracts/src/core/types/encore-names.type.ts`, `packages/foundation/contracts/src/core/types/encore-resource.type.ts` and `packages/foundation/contracts/src/core/types/stackra-manifest.type.ts` — covers: FR-005, AC-003 — route: spec-task

## Phase 2: User Story 1 - A service on Encore caches, reads secrets and stores files (Priority: P1)

**Goal**: three emitters and three drivers.

**Independent Test**: the `encore-resources` golden fixture and the proof in plan.md.

- [x] T002 [US1] the `encore` cache driver in `packages/runtime/cache/src/node/drivers/encore-cache.driver.ts`, `packages/runtime/cache/src/node/functions/provide-encore-cache.function.ts`, `packages/runtime/cache/src/node/constants/encore-cache.constant.ts`, `packages/runtime/cache/src/node/types/encore-cache-operations.type.ts`, `packages/runtime/cache/src/core/constants/cache-drivers.constant.ts` and `packages/runtime/cache/src/node/index.ts` — covers: FR-004, P-004 — route: spec-task
- [x] T003 [US1] the `encore` secret store in `packages/foundation/config/src/core/drivers/encore-secret-store.driver.ts`, `packages/foundation/config/src/core/functions/provide-encore-secrets.function.ts`, `packages/foundation/config/src/core/constants/encore-secrets.constant.ts`, `packages/foundation/config/src/core/constants/secret-store-drivers.constant.ts` and `packages/foundation/config/src/core/index.ts` — covers: FR-004, EC-03, P-005 — route: spec-task
- [x] T004 [US1] the `provided` EncoreBucket driver in `packages/data/filesystem/src/node/drivers/provided-encore-bucket.driver.ts`, `packages/data/filesystem/src/node/functions/provide-encore-buckets.function.ts`, `packages/data/filesystem/src/node/constants/encore-buckets.constant.ts`, `packages/data/filesystem/src/node/types/encore-bucket-calls.type.ts`, the `encore.bucket` option in `packages/data/filesystem/src/core/constants/filesystem-config-schema.constant.ts` and `packages/data/filesystem/src/core/schemas/filesystem-options.schema.ts` — covers: FR-004, EC-05 — route: spec-task
- [x] T005 [US1] the emitters in `packages/developer/gen/src/core/functions/emit-encore-cache.function.ts`, `packages/developer/gen/src/core/functions/emit-encore-secrets.function.ts`, `packages/developer/gen/src/core/functions/emit-encore-buckets.function.ts`, with `runway-selects.function.ts`, `uses-encore-cache.function.ts`, `encore-secret-names.function.ts` and `encore-buckets-of.function.ts`, called from `packages/developer/gen/src/core/functions/generate-member.function.ts` and loaded by `packages/developer/gen/src/core/functions/encore-setup-imports.function.ts` — covers: FR-001, FR-002, FR-003, FR-006, EC-01, EC-02, EC-06, P-001, P-003 — route: spec-task — deps: T002, T003, T004
- [x] T006 [US1] the `encore-resources` fixture in `packages/developer/gen/__golden__/encore-resources/` and `packages/developer/gen/src/node/__tests__/golden.test.ts` — covers: AC-001, AC-005, NFR-001 — route: tests — deps: T005

## Phase 3: User Story 2 - A converted service keeps its existing resources (Priority: P1)

**Goal**: the names, adopted and locked.

**Independent Test**: `encore-resources-of.function.test.ts` and `check-encore-name-lock.function.test.ts`.

- [x] T007 [US2] the rows and rules in `packages/developer/gen/src/core/functions/encore-resources-of.function.ts`, `packages/developer/gen/src/core/functions/default-encore-name.function.ts`, `packages/developer/gen/src/core/constants/encore-name-rules.constant.ts` and `packages/developer/gen/src/core/functions/check-encore-name-lock.function.ts` — covers: FR-005, AC-003, AC-004, P-002 — route: spec-task — deps: T001

## Phase 4: Tests

- [x] T008 unit tests in `packages/developer/gen/src/core/functions/__tests__/` (the three emitters, the resources, the names, the lock, the setup imports), `packages/runtime/cache/src/node/drivers/__tests__/encore-cache.driver.test.ts` and the namespace conformance table, `packages/foundation/config/src/core/drivers/__tests__/encore-secret-store.driver.test.ts` and `packages/data/filesystem/src/node/drivers/__tests__/provided-encore-bucket.driver.test.ts` — covers: FR-001 to FR-006, SC-002 — route: tests — deps: T005, T007
- [x] T009 the Encore parse-and-run proof in the stackra-demo container (plan.md, Proof) — covers: FR-007, AC-002, SC-001 — route: tests — deps: T006

## Phase 5: Polish

- [x] T010 [P] the package manifests regenerated in `packages/runtime/cache/stackra.manifest.json`, `packages/foundation/config/stackra.manifest.json` and `packages/data/filesystem/stackra.manifest.json` — covers: FR-004 — route: spec-task — deps: T002, T003, T004
- [x] T011 [P] docs in the gen, cache, config and filesystem READMEs and AGENTS and `packages/developer/gen/__golden__/README.md` — covers: FR-001 to FR-005 — route: steward-docs — deps: T005
- [x] T012 [P] changeset in `.changeset/encore-resource-emitters.md` — covers: FR-004, FR-005 — route: steward-changesets — deps: T005
