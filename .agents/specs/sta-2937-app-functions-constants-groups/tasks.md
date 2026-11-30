---
description: "Tasks for STA-2937: functions/ and constants/ are app src groups, as in a module"
---

# Tasks: `functions/` and `constants/` are app src groups, as in a module

**Input**: Design documents from `.agents/specs/sta-2937-app-functions-constants-groups/`

**Prerequisites**: plan.md (required), spec.md (required)

## Phase 1: User Story 1 - An app keeps pure helpers and fixed values in named groups (Priority: P1)

**Goal**: the structure tables, gen and the rule accept the two app groups.

**Independent Test**: `groupsFor` on the two suffixes; `generate` on an app fixture holding both groups.

- [x] T001 [US1] Test first: `groupsFor("function")` and `groupsFor("constant")` name the group for modules and apps, with the same suffixes, in `packages/developer/repo-checks/src/node/functions/__tests__/structure-lookups.test.ts` — covers: FR-001, P-001, EC-01, EC-03, AC-001 — route: tests
- [x] T002 [US1] Add the `functions` and `constants` rows to `packages/developer/repo-checks/src/node/constants/app-groups.constant.ts` — covers: FR-001, P-001, AC-001 — route: package — deps: T001
- [x] T003 [US1] Pin that an app holding both groups generates clean and idempotently in `packages/developer/gen/src/node/functions/__tests__/generate.function.test.ts` — covers: FR-004, P-002, AC-002 — route: tests — deps: T002
- [x] T004 [US1] List both groups in the `workspace-layout` rule (`packages/developer/flow-preset/preset/rules/workspace-layout.md`, `.flow/overrides/rules/workspace-layout.md`, `.agents/rules/workspace-layout.md`) and record the preset digest in `.flow/lock.json` — covers: FR-003, EC-02, AC-004 — route: steward-docs — deps: T002

## Phase 2: Polish

- [x] T005 Amend ADR 0294 in `apps/docs/src/docs/adr/0294-programming-model-v3-grammar-folders-identities-and-naming.mdx`, regenerate `apps/docs/src/docs/standards/structure.mdx` and add `.changeset/app-functions-constants-groups.md` — covers: FR-002, FR-005, AC-004 — route: steward-docs — deps: T004
- [x] T006 Run the `@stackra/repo-checks` and gen tests, typecheck, oxlint and oxfmt, the CLI structure tests and `stackra validate --only structure` in `packages/developer/repo-checks/package.json` — covers: SC-001, SC-002, SC-003, SC-004, SC-005, AC-001, AC-002, AC-003, AC-004 — route: verify-fix — deps: T005
