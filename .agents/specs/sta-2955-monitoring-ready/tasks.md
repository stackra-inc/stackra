---
description: "Tasks for STA-2955: monitor our own Workers and CI, ready to apply"
---

# Tasks: Monitor our own Workers and CI, ready to apply

**Input**: Design documents from `.agents/specs/sta-2955-monitoring-ready/`

**Prerequisites**: plan.md, spec.md

## Phase 1: User Story 1 - A Worker that stops serving pages someone (Priority: P1)

**Goal**: every production path probed from outside, including the install path.

**Independent Test**: `uptime-monitors.function.test.ts`, `install-path-script.function.test.ts`, `core-monitoring.test.ts`.

- [x] T001 [US1] keyword and package checks in `packages/infrastructure/infra-observability/src/core/constants/observability-schema.constant.ts`, `packages/developer/runway/src/core/constants/observability-section-schema.constant.ts` and `packages/infrastructure/infra-observability/src/core/functions/observability-plan.function.ts` — covers: FR-002, AC-002, P-001, P-002 — route: spec-task
- [x] T002 [US1] `installPathScript` and the keyword and Playwright monitors in `uptimeMonitors` — covers: FR-002, AC-004, P-003 — route: spec-task — deps: T001
- [x] T003 [US1] the nine checks and the status page host in `runway.yaml` — covers: FR-001, FR-004, AC-001, P-006 — route: spec-task — deps: T002

## Phase 2: User Story 2 - A CI path that stops working pages someone (Priority: P1)

**Goal**: three CI heartbeats declared and beaten.

**Independent Test**: `workflow-heartbeats.function.test.ts`, `observability-plan.function.test.ts`, `core-monitoring.test.ts`.

- [x] T004 [US2] the CI heartbeats key in the schemas and the plan, `packages/infrastructure/infra-observability/src/node/functions/workflow-heartbeats.function.ts` and its stack output in `packages/infrastructure/infra-observability/src/node/functions/observability-stack.function.ts` — covers: FR-003, AC-003, P-001, P-002, P-004 — route: spec-task
- [x] T005 [US2] `.github/workflows/heartbeats.yml` and the nightly `.github/workflows/ci.yml` beat — covers: FR-005, FR-006, NFR-001, NFR-002, AC-001, P-005 — route: spec-task — deps: T004
- [x] T006 [US2] the CI heartbeats and their secret names in `runway.yaml` — covers: AC-001, P-006 — route: spec-task — deps: T005

## Phase 3: Docs

- [x] T007 the monitoring runbook `apps/docs/src/docs/runbooks/monitoring.mdx`, the workflows README `.github/workflows/README.md` and the package README `packages/infrastructure/infra-observability/README.md` — covers: AC-001, SC-001 — route: spec-task — deps: T003, T006
