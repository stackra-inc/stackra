---
description: "Tasks for STA-2932: gen writes the Encore services of a member of an existing multi-member Encore app, committed"
---

# Tasks: gen writes the Encore services of a member of an existing multi-member Encore app, committed

**Input**: Design documents from `.agents/specs/sta-2932-encore-host-app/`

**Prerequisites**: plan.md (required), spec.md (required)

## Phase 1: The paths block

**Goal**: the host app's tsconfig lists every member's `#` imports.

- [x] T001 Test first: open the block in `paths`, add `paths`, replace on a second run, no trailing comma, no `compilerOptions`, in `packages/developer/gen/src/core/functions/__tests__/emit-encore-host-paths.function.test.ts` — covers: FR-002, P-002, EC-03, AC-002 — route: tests
- [x] T002 Add `emitEncoreHostPaths` and `ENCORE_HOST_PATHS_MARKERS` in `packages/developer/gen/src/core/functions/emit-encore-host-paths.function.ts` and `packages/developer/gen/src/core/constants/encore-host-paths-markers.constant.ts` — covers: FR-002, P-002, AC-002 — route: package — deps: T001
- [x] T003 Test first, then add `encoreHostMembers` and `encoreHostPaths` (members in path order, condition objects, the `encore_host_tsconfig` refusals) in `packages/developer/gen/src/node/functions/encore-host-members.function.ts`, `packages/developer/gen/src/node/functions/encore-host-paths.function.ts` and `packages/developer/gen/src/node/functions/__tests__/encore-host-paths.function.test.ts` — covers: FR-002, FR-003, P-001, EC-04, EC-05, EC-08, AC-002 — route: package — deps: T002

## Phase 2: User Story 1 - A member converted inside the existing app builds on Encore Cloud (Priority: P1)

**Goal**: the member is the app's service, with no `encore.app` and no runway id.

**Independent Test**: the `encore-host-app` golden fixture.

- [x] T004 [US1] Test first, then find the host app in `encoreApp` and return `host` in `packages/developer/gen/src/node/functions/encore-app.function.ts` and `packages/developer/gen/src/node/functions/__tests__/encore-app.function.test.ts` — covers: FR-001, EC-01, AC-001 — route: package — deps: T003
- [x] T005 [US1] Add the `encore-host-app` golden fixture (input, expected, refusals) and its row in `packages/developer/gen/src/node/__tests__/golden.test.ts` and `packages/developer/gen/__golden__/README.md` — covers: FR-008, P-004, AC-002, AC-006 — route: tests — deps: T004

## Phase 3: User Story 2 - CI catches output that is missing or stale (Priority: P1)

**Goal**: the committed output and its check.

**Independent Test**: `generate` on the golden shop inside the host app.

- [x] T006 [US2] Test first, then treat the Encore output as committed, delete leftovers and a generated member `encore.app`, refuse an authored one and warn when git ignores the output, in `packages/developer/gen/src/node/functions/generate.function.ts`, `packages/developer/gen/src/node/functions/encore-output-ignored.function.ts`, `packages/developer/gen/src/core/constants/encore-host-committed.constant.ts` and `packages/developer/gen/src/node/__tests__/encore-host-app.test.ts` — covers: FR-004, FR-005, FR-006, FR-007, P-003, EC-02, EC-07, AC-003, AC-005 — route: package — deps: T004

## Phase 4: Polish

- [x] T007 Document the host app in `apps/docs/src/docs/adr/0091-generated-encore-app-in-stackra-folder.mdx` (amendment of 2026-11-30), `packages/developer/gen/README.md`, `packages/developer/gen/AGENTS.md` and `.changeset/gen-encore-host-app.md` — covers: SC-002, AC-001 — route: steward-docs — deps: T006
- [x] T009 Test first, then name the stored schedules' tick after the member (`schedulesCronJobId`) in `packages/developer/gen/src/core/functions/schedules-cron-job-id.function.ts`, `packages/developer/gen/src/core/functions/emit-encore-cron-jobs.function.ts`, `packages/developer/gen/src/core/functions/build-manifest.function.ts`, `packages/runtime/scheduler/src/core/functions/encore-cron-jobs.function.ts` and their tests, with the golden trees refreshed (`UPDATE_GOLDEN=1`) — covers: FR-009, AC-007 — route: package — deps: T006
- [x] T010 Test first, then let the Encore copy of a create-if-missing role block pass on `unique_violation` in `packages/developer/gen/src/core/functions/encore-migration-sql.function.ts` and `packages/developer/gen/src/core/functions/__tests__/encore-migration-sql.function.test.ts` — covers: FR-010, AC-008 — route: package — deps: T009
- [x] T011 Test first, then refuse a host member whose runtime dependencies the app's package.json leaves out in `packages/developer/gen/src/node/functions/encore-host-dependencies.function.ts`, `packages/developer/gen/src/node/functions/encore-app.function.ts`, `packages/developer/gen/src/node/functions/__tests__/encore-host-dependencies.function.test.ts` and `packages/developer/gen/src/node/__tests__/encore-host-app.test.ts`, with the fixture's `packages/developer/gen/__golden__/encore-host-app/input/services/package.json.golden` — covers: FR-011, AC-009 — route: package — deps: T006
- [x] T012 Test first, then name each cron action's CronJob after the member (`memberCronJobId`) in `packages/developer/gen/src/core/functions/member-cron-job-id.function.ts`, `packages/developer/gen/src/core/functions/emit-encore-cron-jobs.function.ts`, `packages/developer/gen/src/core/functions/build-manifest.function.ts`, `packages/runtime/scheduler/src/core/functions/encore-cron-jobs.function.ts` and their tests, and document the app-wide routes in ADR 0091, the gen README and AGENTS.md — covers: FR-009, P-005, EC-09, AC-007 — route: package — deps: T009
- [x] T008 Run the gen tests, typecheck, oxlint and oxfmt, the revert check, and the box 2 proof (two members and a hand-written service in one Encore app: `stackra gen`, `--check`, `encore gen client`, `encore run`) in `packages/developer/gen/package.json` — covers: SC-001, SC-003, SC-004, AC-004 — route: verify-fix — deps: T007
