---
description: "Tasks for STA-2939: member Vitest configs load on a fresh checkout"
---

# Tasks: member Vitest configs load on a fresh checkout

**Input**: Design documents from `.agents/specs/sta-2939-vitest-fresh-checkout/`

**Prerequisites**: plan.md (required), spec.md (required)

## Phase 1: User Story 1 - A member's tests load on a fresh clone (Priority: P1)

**Goal**: no static import of gen's config.

**Independent Test**: Vitest's `resolveConfig` on a throwaway member with no `.stackra/`.

- [x] T001 [US1] Test first: the stand-in, gen's config, and a member config loaded through Vitest in `packages/tooling/vitest/src/__tests__/generated.test.ts` — covers: FR-001, FR-002, P-001, EC-01, AC-001, AC-002, AC-003 — route: tests
- [x] T002 [US1] Add `loadGeneratedConfig` in `packages/tooling/vitest/src/functions/load-generated-config.function.ts`, the entry `packages/tooling/vitest/src/generated.ts` and its export in `packages/tooling/vitest/package.json` — covers: FR-001, FR-002, P-001, AC-001, AC-002 — route: package — deps: T001
- [x] T003 [US1] Use it in every authored member `vitest.config.ts` (`packages/data/database/vitest.config.ts` and the 109 others) — covers: FR-003, P-002, EC-02, AC-001 — route: package — deps: T002

## Phase 2: User Story 3 - gen keeps and explains the new form (Priority: P2)

- [x] T004 [US3] Test first, then the Vitest fix text in `packages/developer/gen/src/node/functions/generate.function.ts`, tests in `packages/developer/gen/src/node/functions/__tests__/generate.function.test.ts` — covers: FR-004, P-003, AC-004, AC-005 — route: package — deps: T002

## Phase 3: User Story 2 - The editor loads one config (Priority: P1)

- [x] T005 [US2] Root `vitest.config.ts` with the member projects, `vitest` in the root `package.json`, the Vitest extension settings in `.vscode/settings.json` — covers: FR-005, P-004, EC-03, AC-006 — route: package — deps: T003

## Phase 4: Polish

- [x] T006 Docs and changeset: `packages/tooling/vitest/README.md`, `apps/docs/src/docs/runbooks/runway.mdx`, `.changeset/vitest-fresh-checkout.md` — covers: SC-004, AC-001, AC-006 — route: steward-docs — deps: T005
- [x] T007 Run the tests, typecheck, oxlint and oxfmt of `packages/tooling/vitest` and `packages/developer/gen`, and `vitest list` at the root of a fresh clone — covers: SC-001, SC-002, SC-003, SC-004, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006 — route: verify-fix — deps: T006
