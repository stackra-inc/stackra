---
description: "Task list for STA-3065: a KPI band wraps when its figures do not fit, and its contract says so"
---

# Tasks: a KPI band wraps when its figures do not fit, and its contract says so

**Input**: Design documents from `.agents/specs/sta-3065-kpi-group/`

**Prerequisites**: plan.md (required), spec.md (required). The owner approved the spec and plan on 2026-12-03.

## Rules (checked by `pnpm spec:gate tasks <tasks.md>`)

- Line format: `- [ ] T012 [P] [US1] <description> in <path> — covers: FR-003, P-002 — route: spec-task — deps: T010`
- Every task covers an acceptance criterion and names its files in backticks; every FR and AC is covered.
- Nothing installs, builds or tests on a workstation: the checkpoint runs on the box after the merge, under the label
  `needs-testing` (AGENTS.md, "Tests run later").

## Phase 1: Setup

- [x] T001 The wrapping band, built in commit b7d2e4a9e, in `packages/design-system/ui/src/react/kpi-group/kpi-group.tsx` — covers: FR-001, FR-002, FR-003, AC-001, AC-002, AC-003, P-001, P-002, P-003 — route: frontend
  - Also in that commit: `react/stat/stat.tsx`, `react/kpi/kpi.tsx`, `react/stat/use-figure.ts`,
    `core/functions/figure-of.function.ts` and their unit tests. No rendered output changes after it (NFR-001).
- [x] T002 The ADR 0307 Note and the changeset, written in commit a65b85517, in `apps/docs/src/docs/adr/0307-panel-v3-1-resource-tables-placements-widgets-slots-and-dashboards.mdx` and `.changeset/ui-kpi-group-wrap.md` — covers: FR-005, AC-005, P-004 — route: adr

## Phase 2: User Story 1 - Every figure in a band is whole (Priority: P1)

**Goal**: the comments of the band say what the code does.

**Independent Test**: `git grep -i "owner must"` (SC-003), and `kpi-group.e2e.test.ts` once STA-3110 lands.

- [x] T003 [US1] Replace the sentence that says the owner must accept the departure from ADR 0307 in the file comment of `packages/design-system/ui/src/react/kpi-group/kpi-group.tsx` — covers: FR-005, AC-005, P-004 — route: frontend — deps: T002
  - It names ADR 0307 decision 18 as amended on 2026-12-03 (STA-3119, owner) in Boundary and in Governing
    contract. Comment only.
- [x] T004 [US1] Replace "owner decision pending" and "awaits the owner" in the comments of `packages/design-system/ui/src/react/kpi-group/__tests__/kpi-group.e2e.test.ts`, and tag the file `@covers` — covers: FR-001, FR-002, FR-005, AC-001, AC-002, AC-005, P-001, P-002 — route: tests — deps: T002
  - Comments only; the tests stay `test.fixme` until STA-3110.

## Phase 3: User Story 2 - The contract says what the band does (Priority: P2)

**Goal**: `KpiGroupContractProps` states the Band of ADR 0307 decision 18 as amended.

**Independent Test**: read the comment against the ADR 0307 Note of 2026-12-03.

- [x] T005 [US2] Rewrite the doc comment of `packages/design-system/ui/src/contracts/types/kpi-group-contract-props.type.ts` as plan.md words it — covers: FR-004, AC-004, P-004 — route: contract — deps: T002
  - The type does not change.

## Phase 4: Polish

- [x] T006 Check SC-003: `git grep -i "owner must"` over `packages/design-system/ui` and `.changeset/ui-kpi-group-wrap.md` finds no line about the Band — covers: SC-003, AC-005 — route: review — deps: T003, T004, T005
- [x] T008 Trace the spec: tag the unit tests that prove a whole figure (AC-003, P-003) in `packages/design-system/ui/src/core/functions/__tests__/figure-of.function.test.ts`, `packages/design-system/ui/src/react/stat/__tests__/stat.test.tsx` and `packages/design-system/ui/src/react/kpi/__tests__/kpi.test.tsx`, and add the records test `packages/design-system/ui/src/react/kpi-group/__tests__/kpi-group-records.test.ts` — covers: FR-003, FR-004, FR-005, AC-003, AC-004, AC-005, P-003, P-004 — route: tests — deps: T001, T002, T003, T004, T005
  - FR-003 is traced through P-003 (the gate accepts an FR through a tested P that validates it): the unit tests prove
    the text and the classes of a figure, not that no part of it is out of view, which only a browser shows
    (`kpi-group.e2e.test.ts`, `test.fixme` until STA-3110). The records test reads the contract comment, the web
    `KpiGroup` file comment, the e2e comment, the changeset and the ADR 0307 page as text.
- [ ] T007 Checkpoint: `pnpm verify`
