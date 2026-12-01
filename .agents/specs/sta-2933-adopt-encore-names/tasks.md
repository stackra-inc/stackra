---
description: "Tasks for STA-2933: adopt and lock existing Encore resource names"
---

# Tasks: adopt and lock existing Encore resource names

**Input**: Design documents from `.agents/specs/sta-2933-adopt-encore-names/`

**Prerequisites**: plan.md, spec.md

## Phase 1: Contracts

- [x] T001 `EncoreNames`, `EncoreResource`, `ServiceDefinition.encore` and `StackraManifest.encore` in `packages/foundation/contracts/src/core/types/encore-names.type.ts`, `packages/foundation/contracts/src/core/types/encore-resource.type.ts`, `packages/foundation/contracts/src/core/types/service-definition.type.ts`, `packages/foundation/contracts/src/core/types/stackra-manifest.type.ts` and `packages/foundation/contracts/src/core/index.ts`, with `packages/foundation/contracts/src/core/functions/__tests__/define-service.function.test.ts` — covers: FR-004, FR-005, AC-004, AC-005 — route: spec-task

## Phase 2: User Story 1 - A converted service keeps its existing names and routes (Priority: P1)

**Goal**: one list of resources, named once, adopted by subject.

**Independent Test**: `src/node/__tests__/adopted-encore-names.test.ts`.

- [x] T002 [US1] the names and their section in `packages/developer/gen/src/core/functions/default-encore-name.function.ts`, `packages/developer/gen/src/core/functions/encore-name-of.function.ts`, `packages/developer/gen/src/core/functions/encore-resources-of.function.ts`, `packages/developer/gen/src/core/constants/encore-name-rules.constant.ts` and `packages/developer/gen/src/core/constants/encore-path-prefix.constant.ts`, exported from `packages/developer/gen/src/core/index.ts` — covers: FR-001, FR-004, FR-006, AC-004, P-001, P-004, P-006 — route: spec-task — deps: T001
- [x] T003 [US1] the shared plans in `packages/developer/gen/src/core/functions/encore-subscriptions-of.function.ts`, `packages/developer/gen/src/core/functions/cron-jobs-of.function.ts`, `packages/developer/gen/src/core/functions/integration-wire-names.function.ts`, `packages/developer/gen/src/core/types/encore-subscription-plan.type.ts`, `packages/developer/gen/src/core/types/encore-topic-source.type.ts` and `packages/developer/gen/src/core/types/cron-job-row.type.ts` — covers: FR-001, FR-002, AC-006 — route: spec-task
- [x] T004 [US1] the adopted names read in `packages/developer/gen/src/node/functions/read-member-facts.function.ts`, `packages/developer/gen/src/node/types/member-facts.type.ts`, `packages/developer/gen/src/node/functions/discover-member.function.ts` and `packages/developer/gen/src/core/types/member-ir.type.ts` — covers: FR-004, AC-004 — route: spec-task — deps: T001
- [x] T005 [US1] the section and the root in `packages/developer/gen/src/core/functions/build-manifest.function.ts`, `packages/developer/gen/src/core/functions/derive-endpoint.function.ts` and `packages/developer/gen/src/core/functions/check-endpoints.function.ts` — covers: FR-001, FR-005, AC-005, P-005 — route: spec-task — deps: T002
- [x] T006 [US1] the emitters in `packages/developer/gen/src/core/functions/emit-encore-service.function.ts`, `packages/developer/gen/src/core/functions/emit-encore-database.function.ts`, `packages/developer/gen/src/core/functions/emit-encore-events.function.ts`, `packages/developer/gen/src/core/functions/emit-encore-queues.function.ts`, `packages/developer/gen/src/core/functions/emit-encore-cron-jobs.function.ts` and `packages/developer/gen/src/core/functions/generate-member.function.ts` — covers: FR-002, NFR-001, AC-006, P-002 — route: spec-task — deps: T002, T003
- [x] T007 [US1] the conversion fixture in `packages/developer/gen/__golden__/adopted-encore-names/` and `packages/developer/gen/src/node/__tests__/adopted-encore-names.test.ts` — covers: FR-002, FR-004, FR-005, AC-001, SC-001 — route: tests — deps: T006

## Phase 3: User Story 2 - A name, once generated, does not drift (Priority: P1)

**Goal**: the lock.

**Independent Test**: `check-encore-name-lock.function.test.ts`.

- [x] T008 [US2] the lock in `packages/developer/gen/src/core/functions/check-encore-name-lock.function.ts` and `packages/developer/gen/src/core/functions/check-identity-lock.function.ts` — covers: FR-003, AC-002, AC-003, P-003 — route: spec-task — deps: T005
- [x] T009 [US2] the refusal fixture in `packages/developer/gen/__golden__/refusal-encore-name-changed/` and `packages/developer/gen/src/node/__tests__/golden.test.ts` — covers: FR-003, AC-002 — route: tests — deps: T008

## Phase 4: Tests

- [x] T010 unit tests in `packages/developer/gen/src/core/functions/__tests__/` (the new functions; the emitters, `deriveEndpoint`, `checkEndpoints`, `buildManifest` and `checkIdentityLock` with adopted names) and `packages/developer/gen/src/node/functions/__tests__/read-member-facts.function.test.ts` — covers: FR-001 to FR-006, AC-002 to AC-005, SC-002 — route: tests — deps: T006, T008

## Phase 5: Polish

- [x] T011 [P] the golden snapshots and the service manifests regenerated in `packages/developer/gen/__golden__/` and `services/example/stackra.manifest.json`, `services/health/stackra.manifest.json` — covers: NFR-001, AC-006 — route: spec-task — deps: T006
- [x] T012 [P] docs in `packages/developer/gen/README.md`, `packages/developer/gen/AGENTS.md` and `packages/developer/gen/__golden__/README.md` — covers: FR-003, FR-004, FR-005, AC-002, AC-004, AC-005 — route: steward-docs — deps: T008
- [x] T013 [P] changeset in `.changeset/encore-adopted-names.md` — covers: FR-004, AC-004 — route: steward-changesets — deps: T006

## Phase 6: Review findings

- [x] T014 refuse an `encore` value not written inline (`encoreNotInline` in `packages/developer/gen/src/node/functions/read-member-facts.function.ts`, refused in `packages/developer/gen/src/core/functions/encore-resources-of.function.ts`), with unit tests and the `packages/developer/gen/__golden__/refusal-encore-name-not-inline/` fixture — covers: FR-004, AC-004, EC-05 — route: tests — deps: T006
- [x] T015 refuse a `defineService` argument that is not static data or an adopted name written as a reference (`serviceDefinitionNotStatic` in `packages/developer/gen/src/node/functions/read-member-facts.function.ts`, `references` from `staticLiteral` and `defineCall`, refused in `packages/developer/gen/src/core/functions/encore-resources-of.function.ts`), with unit tests and the `packages/developer/gen/__golden__/refusal-encore-argument-not-static/` fixture — covers: FR-004, AC-004, EC-06 — route: tests — deps: T014
