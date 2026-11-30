---
description: "Tasks for STA-2936: adopt an applied raw-SQL migration history, and accept a product's folders and integrations"
---

# Tasks: adopt an applied raw-SQL migration history, and accept a product's folders and integrations

**Input**: Design documents from `.agents/specs/sta-2936-adopt-migration-history/`

**Prerequisites**: plan.md (required), spec.md (required)

## Phase 1: User Story 1 - An existing Encore database keeps its history (Priority: P1)

**Goal**: the applied files head the stream byte for byte and the compiled steps number after them.

**Independent Test**: `compileMigrations` on a hermetic host.

- [x] T001 [US1] Test first: version order, bytes, down files, the SHA-256 and every refusal in `packages/developer/gen/src/node/functions/__tests__/read-adopted-migrations.function.test.ts` — covers: FR-001, FR-005, P-006, P-007, EC-01, AC-007 — route: tests
- [x] T002 [US1] Add `readAdoptedMigrations` and the `adopted` field of `MigrationUnit` in `packages/developer/gen/src/node/functions/read-adopted-migrations.function.ts` and `packages/developer/gen/src/core/types/migration-unit.type.ts` — covers: FR-001, FR-005, P-003, P-006, P-007, AC-007 — route: package — deps: T001
- [x] T003 [US1] Test first: adopted names and the sequence after them in `packages/developer/gen/src/core/functions/__tests__/emit-migrations.function.test.ts` — covers: FR-002, P-001, P-002, AC-001 — route: tests — deps: T002
- [x] T004 [US1] Keep adopted names and continue the sequence in `packages/developer/gen/src/core/functions/migration-step-names.function.ts` and `packages/developer/gen/src/core/functions/emit-migrations.function.ts` — covers: FR-002, P-001, P-002, AC-001 — route: package — deps: T003
- [x] T005 [US1] Test first, then head the stream with the history, lock it and release its statements in `packages/developer/gen/src/node/functions/compile-migrations.function.ts` and its test — covers: FR-002, FR-003, FR-006, EC-03, EC-04, AC-001, AC-005 — route: package — deps: T004
- [x] T006 [US1] Test first, then copy adopted files to Encore unchanged in `packages/developer/gen/src/core/functions/encore-migration-files.function.ts`, used by `packages/developer/gen/src/node/functions/generate.function.ts` — covers: FR-006, EC-02, AC-008 — route: package — deps: T005

## Phase 2: User Story 2 - An applied file never changes (Priority: P1)

- [x] T007 [US2] Test first, then no gap for an adopted file and `migration_adopted_late` in `packages/developer/gen/src/core/functions/check-migration-lock.function.ts` and its test — covers: FR-003, FR-004, P-003, P-004, AC-003, AC-004 — route: package — deps: T002

## Phase 3: User Story 3 - The validator accepts a product's layout (Priority: P2)

- [x] T008 [US3] Test first, then `tierFor`, `runwayKindOf(path, members)`, `serviceKeysOf` and `checkRunwayFiles({ members })` in `packages/developer/repo-checks/src/node/functions/tier-for.function.ts`, `packages/developer/repo-checks/src/node/functions/runway-kind-of.function.ts`, `packages/developer/repo-checks/src/node/functions/service-keys-of.function.ts`, `packages/developer/repo-checks/src/node/functions/check-runway-files.function.ts`, `packages/developer/repo-checks/src/node/functions/structure-findings.function.ts` and `packages/developer/repo-checks/src/node/functions/__tests__/repository-checks.test.ts` — covers: FR-007, FR-008, P-005, P-008, EC-06, AC-006 — route: package
- [x] T009 [US3] Test first, then read an integration with no `define*` call as an app in `packages/developer/gen/src/node/functions/read-member-facts.function.ts` and its test — covers: FR-009, P-009, EC-07, AC-009 — route: package

## Phase 4: Polish

- [x] T010 Document the history and the layouts in `apps/docs/src/docs/adr/0159-migrations-gen-ordered-sql-and-safety-rules.mdx`, `packages/developer/gen/README.md`, `packages/developer/repo-checks/README.md` and `.changeset/adopted-migration-history.md` — covers: SC-001, SC-002, AC-001, AC-006 — route: steward-docs — deps: T009
- [x] T011 Run the gen and repo-checks tests, typecheck, oxlint and oxfmt, `stackra gen --check` on the reference services and the Encore proof on box 2, in `packages/developer/gen/package.json` — covers: SC-001, SC-002, SC-003, SC-004, AC-002 — route: verify-fix — deps: T010
