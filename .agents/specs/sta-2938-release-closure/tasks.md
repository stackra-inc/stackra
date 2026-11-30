---
description: "Tasks for STA-2938: latest moves only after a complete, installable release"
---

# Tasks: `latest` moves only after a complete, installable release

**Input**: Design documents from `.agents/specs/sta-2938-release-closure/`

**Prerequisites**: plan.md, spec.md

## Phase 1: User Story 2 - A broken release is refused (Priority: P1)

**Goal**: nothing is published when a public package depends on something never published.

**Independent Test**: `tools/scripts/__tests__/runway-npm-workflow.test.mjs`.

- [x] T001 [US2] the closure preflight in `.github/workflows/runway-npm.yml` — covers: FR-001, AC-003, P-004 — route: spec-task

## Phase 2: User Story 1 - A new user installs `latest` (Priority: P1)

**Goal**: publish under `staged`, read the closure back, then move `latest`.

**Independent Test**: `tools/scripts/__tests__/runway-npm-workflow.test.mjs`.

- [x] T002 [US1] staged publish, closure read-back and the `latest` move in `.github/workflows/runway-npm.yml` — covers: FR-002, FR-003, FR-004, NFR-001, AC-001, AC-002, P-001, P-002, P-003 — route: spec-task — deps: T001

## Phase 3: User Story 3 - `latest` is proven installable (Priority: P1)

**Goal**: the install smoke before and after the move.

**Independent Test**: `tools/scripts/__tests__/runway-npm-workflow.test.mjs`.

- [x] T003 [US3] input `install-smoke` and the smoke in `.github/workflows/runway-npm.yml`; `install-smoke` in `.github/workflows/release.yml` — covers: FR-005, FR-006, AC-004, AC-005, P-002, P-005 — route: spec-task — deps: T002
- [x] T004 tests in `tools/scripts/__tests__/runway-npm-workflow.test.mjs` — covers: FR-001 to FR-006, AC-001 to AC-005, SC-001 — route: tests — deps: T003

## Phase 4: Polish

- [x] T006 [US1] the re-run tags what a stopped run published (step 2 of `.github/workflows/runway-npm.yml`) and its tests — covers: NFR-002, AC-006, EC-04 — route: spec-task — deps: T004
- [x] T005 [P] docs in `apps/docs/src/docs/runbooks/release.mdx` and `.github/workflows/README.md` — covers: FR-002, FR-004, FR-005, AC-001, AC-005 — route: steward-docs — deps: T003
