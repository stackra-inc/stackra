# Tasks: Strata, Stackra's own look, ported into @stackra/tokens and @stackra/ui

**Input**: `.agents/specs/sta-3192-strata-look/`

**Prerequisites**: `plan.md`, `spec.md`

One phase per delivery step of ADR 0537, each with its Linear issue. The issue numbers are not in step order: step 4
is STA-3196 and step 7 is STA-3195. Every code step runs its checks on the box, never on a workstation.

## Phase 1: Step 1, the decision record (US1) [STA-3192]

- [x] T001 [US1] Reserve 0537 in `apps/docs/adr/numbers.yaml` on its own branch, then set it to proposed on this branch — covers: FR-001, AC-001, P-001 — route: adr [STA-3192]
- [x] T002 [US1] Write ADR 0537 in `apps/docs/src/docs/adr/0537-stackra-strata-look.mdx` and list it in `apps/docs/src/docs/adr/index.mdx` — covers: FR-001, AC-001, P-001 — route: adr — deps: T001 [STA-3192]
- [x] T003 [US1] Dated Notes naming 0537 on `apps/docs/src/docs/adr/0463-stackra-brand-neutral-steel-accent.mdx`, `apps/docs/src/docs/adr/0520-stackra-champagne-core-for-the-engine.mdx` and `apps/docs/src/docs/adr/0319-stackra-brand-steel-blue-accent-and-glass-buttons.mdx` — covers: FR-001, AC-001, P-001 — route: adr — deps: T002 [STA-3192]
- [x] T004 [US1] Spec, plan and tasks in `.agents/specs/sta-3192-strata-look/spec.md`, `.agents/specs/sta-3192-strata-look/plan.md` and `.agents/specs/sta-3192-strata-look/tasks.md` — covers: FR-001, AC-001 — route: spec-draft — deps: T002 [STA-3192]
- [ ] T005 [US1] The owner amends figentra/brand §31 and §39 with the text of the STA-3192 report; the brand commit is then named in the sources of `apps/docs/src/docs/adr/0537-stackra-strata-look.mdx` — covers: FR-001, AC-001 — route: adr — deps: T003 [STA-3192]
- [ ] T006 [US1] The owner's Clarified and Planned approvals in `.agents/specs/sta-3192-strata-look/spec.md`; on acceptance, ADR 0537 moves to accepted in `apps/docs/adr/numbers.yaml` and `apps/docs/src/docs/adr/index.mdx` — covers: FR-001, AC-001, SC-005 — route: review — deps: T004, T005 [STA-3192]
- [ ] T007 Checkpoint: `pnpm spec:gate dir --key STA-3192` [STA-3192]

## Phase 2: Step 2, neutral hooks in the components (US2) [STA-3193]

**Goal**: the line-look rules have stable names to select; nothing changes on screen.

**Independent Test**: the playground's suites pass unchanged under the stackra theme, and unit tests find each attribute.

- [x] T008 [P] [US2] Tests first for the stat, KPI and sidebar slots in `packages/design-system/ui/src/react/stat/__tests__/stat.test.tsx`, `packages/design-system/ui/src/react/kpi-group/__tests__/kpi-group.test.tsx` and `packages/design-system/ui/src/react/sidebar/__tests__/sidebar.test.tsx` — covers: FR-002, AC-002, P-002 — route: tests — deps: T007 [STA-3193]
- [x] T009 [P] [US2] Tests first for the avatar shape, badge dot, cell type and tab variant in `packages/design-system/ui/src/react/avatar/__tests__/avatar.test.tsx`, `packages/design-system/ui/src/react/badge/__tests__/badge.test.tsx`, `packages/design-system/ui/src/react/data-table/__tests__/data-table-columns.test.tsx` and `packages/design-system/ui/src/react/tabs/__tests__/tabs.test.tsx` — covers: FR-003, FR-004, AC-002, P-002 — route: tests — deps: T007 [STA-3193]
- [x] T010 [P] [US2] `data-slot` on the five parts in `packages/design-system/ui/src/react/stat/stat.tsx`, `packages/design-system/ui/src/react/kpi-group/kpi-group.tsx`, `packages/design-system/ui/src/react/sidebar/sidebar-group.tsx` and `packages/design-system/ui/src/react/sidebar/sidebar-menu-item.tsx` — covers: FR-002, FR-023, AC-002, P-002 — route: frontend — deps: T008 [STA-3193]
- [x] T011 [P] [US2] `data-shape`, `data-dot`, `data-type` from the column's `type`, and the tab variant if HeroUI shares one class, in `packages/design-system/ui/src/react/avatar/avatar.tsx`, `packages/design-system/ui/src/react/badge/badge.tsx`, `packages/design-system/ui/src/react/data-table/data-table.tsx` and `packages/design-system/ui/src/react/tabs/tabs.tsx` — covers: FR-003, FR-004, FR-023, AC-002, P-002 — route: frontend — deps: T009 [STA-3193]
- [x] T012 [US2] Answer the ids-in-mono question of `.agents/specs/sta-3192-strata-look/plan.md` at review; a contract change goes back through the spec as an amendment — covers: FR-004, AC-002 — route: review — deps: T011 — closed by decision, no code (owner, 2026-12-03, spec amendment (m)) [STA-3193]
- [ ] T013 Checkpoint: `pnpm verify` [STA-3193]

## Phase 3: Step 3, the look switch (US2) [STA-3194]

**Goal**: themes can ask for the line look; no theme does yet, and every theme gains the coarse-pointer rule.

**Independent Test**: the stackra stylesheet differs from 0.33.1's by the coarse-pointer block only.

- [x] T014 [P] [US2] Tests first for `layout.look` in `packages/design-system/tokens/src/core/functions/__tests__/define-theme.function.test.ts`, `packages/design-system/tokens/src/core/functions/__tests__/parse-theme-json.function.test.ts` and `packages/design-system/tokens/src/core/functions/__tests__/derive-theme.function.test.ts` — covers: FR-005, AC-003, P-003 — route: tests — deps: T013 [STA-3194]
- [x] T015 [P] [US2] Tests first for the empty line block, the action fallback and the coarse-pointer rule in `packages/design-system/tokens/src/core/functions/__tests__/render-web-css.function.test.ts` and `packages/design-system/tokens/src/core/functions/__tests__/render-line-look-css.function.test.ts` — covers: FR-006, FR-007, FR-008, AC-003, AC-004, P-004 — route: tests — deps: T013 [STA-3194]
- [x] T016 [US2] `ThemeLook` and `layout.look` in `packages/design-system/tokens/src/contracts/types/theme-layout.type.ts`, carried by `packages/design-system/tokens/src/core/functions/define-theme.function.ts`, `packages/design-system/tokens/src/core/functions/parse-theme-json.function.ts` and `packages/design-system/tokens/src/core/functions/derive-theme.function.ts` — covers: FR-005, AC-003, P-003 — route: package — deps: T014 [STA-3194]
- [x] T017 [US2] `renderLineLookCss` (empty for a filled theme) in `packages/design-system/tokens/src/core/functions/render-line-look-css.function.ts`; the action fallback and the coarse-pointer block in `packages/design-system/tokens/src/core/functions/render-web-css.function.ts`; regenerate `packages/design-system/tokens/assets/public/themes/stackra/web.css` — covers: FR-006, FR-007, FR-008, AC-003, AC-004, P-004 — route: package — deps: T015, T016 [STA-3194]
- [x] T018 [US2] Minor changeset for `@stackra/tokens` in `.changeset/strata-look-switch.md` — covers: FR-005, AC-003 — route: steward-changesets — deps: T017 [STA-3194]
- [ ] T019 Checkpoint: `pnpm verify` [STA-3194]

## Phase 4: Step 4, the Strata theme, opt-in (US2) [STA-3196]

**Goal**: an app that imports `themes/strata/web.css` gets ADR 0537's values; nobody else changes.

**Independent Test**: `checkTheme` passes every Strata pair, and the playground pick draws Strata in both modes.

- [x] T020 [US2] Tests first for the values, the pairs and the native sizes in `packages/design-system/tokens/src/core/constants/__tests__/strata-theme.constant.test.ts` — covers: FR-009, FR-010, FR-011, AC-005, AC-006, P-005, P-006, SC-001 — route: tests — deps: T019 [STA-3196]
- [x] T021 [US2] `STRATA_THEME` in `packages/design-system/tokens/src/core/constants/strata-theme.constant.ts` and `STRATA_CONTRAST_PAIRS` in `packages/design-system/tokens/src/core/constants/strata-contrast-pairs.constant.ts`, exported from `packages/design-system/tokens/src/core/index.ts` — covers: FR-009, FR-010, AC-005, P-005 — route: package — deps: T020 [STA-3196]
- [ ] T022 [US2] Render `packages/design-system/tokens/assets/public/themes/strata/web.css` and `packages/design-system/tokens/assets/public/themes/strata/native.css` — covers: FR-009, FR-011, AC-005, AC-006, P-006 — route: package — deps: T021 — left for the box: generated by `pnpm --filter @stackra/tokens exec vitest run -u`, never hand-written (spec amendment (x)) [STA-3196]
- [x] T023 [P] [US2] The kit line in `packages/design-system/tokens/ORIGIN.md` (repository and commit `5e9015f`) and the theme in `packages/design-system/tokens/README.md` — covers: FR-009, AC-005 — route: steward-docs — deps: T022 [STA-3196]
- [x] T024 [P] [US2] The playground pick in `apps/playground/src/constants/brand-themes/strata.json` and `apps/playground/src/constants/brand-themes/brand-themes.constant.ts` — covers: FR-009, AC-005, AC-014 — route: frontend — deps: T022 [STA-3196]
- [x] T025 [P] [US2] Strata in `apps/docs/src/docs/design-system.mdx` and its Arabic twin `apps/docs/src/docs/design-system.ar.mdx` — covers: FR-009, AC-005 — route: steward-docs — deps: T022 [STA-3196]
- [x] T026 [US2] Minor changeset in `.changeset/strata-theme.md` — covers: FR-009, AC-005 — route: steward-changesets — deps: T023, T024, T025 [STA-3196]
- [ ] T027 Checkpoint: `pnpm verify` [STA-3196]

## Phase 5: Step 5, the line look for controls (US2) [STA-3197]

**Goal**: buttons, fields, checkbox, switch, chips, badges and labels draw Strata's line look.

**Independent Test**: under Strata only `core` is solid, every button keeps its focus ring, the switch is square and the
radio round.

- [ ] T028 [US2] Tests first for the label, button, field, selection and tag groups in `packages/design-system/tokens/src/core/functions/__tests__/render-line-look-css.function.test.ts` — covers: FR-012, FR-013, AC-007, AC-008, P-007, P-008 — route: tests — deps: T027 [STA-3197]
- [ ] T029 [US2] The control groups and the Arabic label twin in `packages/design-system/tokens/src/core/functions/render-line-look-css.function.ts`; regenerate `packages/design-system/tokens/assets/public/themes/strata/web.css` — covers: FR-012, FR-013, AC-007, AC-008, P-007, P-008 — route: package — deps: T028 [STA-3197]
- [ ] T030 [US2] End-to-end checks of the focus ring on every button variant and the square switch under Strata in `apps/playground/e2e/__tests__/strata.e2e.test.ts` — covers: FR-012, AC-007, AC-008, SC-004 — route: e2e — deps: T029 [STA-3197]
- [ ] T031 Checkpoint: `pnpm verify` [STA-3197]

## Phase 6: Step 6, the line look for structure (US2) [STA-3198]

**Goal**: tabs, tables, cards, the KPI band, the shell, menus and overlays draw Strata's line look; cells wrap.

**Independent Test**: in Arabic every selected marker sits on the right; a long cell wraps unless its column sets
`wrap: false`.

- [ ] T032 [P] [US2] Tests first for the tabs, table, structure, overlay and menu groups in `packages/design-system/tokens/src/core/functions/__tests__/render-line-look-css.function.test.ts` — covers: FR-014, FR-015, AC-009, AC-010, P-009, P-010 — route: tests — deps: T031 [STA-3198]
- [ ] T033 [P] [US2] Tests first for one control height in `packages/design-system/ui/src/react/filter-bar/__tests__/filter-bar.test.tsx` and `packages/design-system/ui/src/react/data-view/__tests__/data-view-tools.test.tsx` — covers: FR-016, AC-014, P-011 — route: tests — deps: T031 [STA-3198]
- [ ] T034 [US2] The structure groups in `packages/design-system/tokens/src/core/functions/render-line-look-css.function.ts`; regenerate `packages/design-system/tokens/assets/public/themes/strata/web.css` — covers: FR-014, FR-015, AC-009, AC-010, P-009, P-010 — route: package — deps: T032 [STA-3198]
- [ ] T035 [US2] The small control size in `packages/design-system/ui/src/react/filter-bar/filter-bar.tsx` and `packages/design-system/ui/src/react/data-view/data-view.tsx` — covers: FR-016, FR-023, AC-014, P-011 — route: frontend — deps: T033 [STA-3198]
- [ ] T036 [US2] End-to-end and axe checks of light, dark, English, Arabic, 200% text, reduced motion and a coarse pointer under Strata in `apps/playground/e2e/__tests__/strata.e2e.test.ts` — covers: FR-007, FR-014, FR-015, AC-004, AC-009, AC-010, AC-014, SC-003 — route: e2e — deps: T034, T035 [STA-3198]
- [ ] T037 [US2] Minor changesets for `@stackra/tokens` and `@stackra/ui` in `.changeset/strata-line-look.md` — covers: FR-012, FR-014, AC-007 — route: steward-changesets — deps: T036 [STA-3198]
- [ ] T038 Checkpoint: `pnpm verify` [STA-3198]

## Phase 7: Step 7, dither as the one ornament (US4) [STA-3195]

**Goal**: the empty state, the state layout and area charts can carry the brand's dither, hidden from assistive
technology and still under reduced motion.

**Independent Test**: an empty state under Strata with no media draws the tile; under the stackra theme it draws none.

- [ ] T039 [P] [US4] Tests first for the media slot and the tile in `packages/design-system/ui/src/react/empty-state/__tests__/empty-state.test.tsx` and `packages/design-system/ui/src/react/state-layout/__tests__/state-layout.test.tsx` — covers: FR-017, FR-019, AC-011, P-012 — route: tests — deps: T038 [STA-3195]
- [ ] T040 [P] [US4] Tests first for the chart fill in `packages/design-system/ui/src/react/chart/__tests__/dither-fill.test.tsx` and `packages/design-system/ui/src/react/area-chart/__tests__/area-chart.test.tsx` — covers: FR-018, FR-019, AC-011, P-012 — route: tests — deps: T038 [STA-3195]
- [ ] T041 [US4] `media` in `packages/design-system/ui/src/contracts/types/state-contract-props.type.ts` and `fill` in `packages/design-system/ui/src/contracts/types/area-chart-contract-props.type.ts`, reviewed as contract changes — covers: FR-017, FR-018, AC-011 — route: contract — deps: T039, T040 [STA-3195]
- [ ] T042 [P] [US4] The media slot and the tile in `packages/design-system/ui/src/react/empty-state/empty-state.tsx`, `packages/design-system/ui/src/react/state-layout/state-layout.tsx`, `packages/design-system/ui/src/native/empty-state/empty-state.tsx` and `packages/design-system/ui/src/native/state-layout/state-layout.tsx` — covers: FR-017, FR-019, FR-023, AC-011, P-012 — route: frontend — deps: T041 [STA-3195]
- [ ] T043 [P] [US4] The dither fill in `packages/design-system/ui/src/react/chart/dither-fill.tsx` and `packages/design-system/ui/src/react/area-chart/area-chart.tsx`; the lit dots of `packages/design-system/ui/src/react/progress-bar/progress-bar.tsx`; reduced motion in `packages/design-system/ui/src/react/dither-art/dither-art.tsx` — covers: FR-018, FR-019, FR-023, AC-011, P-012 — route: frontend — deps: T041 [STA-3195]
- [ ] T044 [US4] Minor changeset for `@stackra/ui` in `.changeset/strata-dither.md` — covers: FR-017, FR-018, AC-011 — route: steward-changesets — deps: T042, T043 [STA-3195]
- [ ] T045 [US4] Run Academorix's `theme-bridge.test.mjs` against the 0.34 pre-release and record the result on STA-3195 — covers: FR-023, AC-015, SC-006 — route: review — deps: T044 [STA-3195]
- [ ] T046 Checkpoint: `pnpm verify` [STA-3195]

## Phase 8: Step 8, Strata becomes the default (US3) [STA-3199]

**Goal**: in 0.35 the stackra theme is Strata, and today's look stays one release as the classic theme.

**Independent Test**: the stackra and strata stylesheets are equal, and the classic stylesheet equals 0.34's stackra.

- [ ] T047 [US3] The owner sees Strata running in the playground and says go on STA-3199; tests first in `packages/design-system/tokens/src/core/constants/__tests__/stackra-theme.constant.test.ts` (the steel `focus` assertion moves to the classic theme) — covers: FR-020, AC-012, P-013 — route: tests — deps: T046 [STA-3199]
- [ ] T048 [US3] 0.34's stackra values into `packages/design-system/tokens/src/core/constants/stackra-classic-theme.constant.ts`; Strata's values into `packages/design-system/tokens/src/core/constants/stackra-theme.constant.ts`, `packages/design-system/tokens/src/core/constants/stackra-contrast-pairs.constant.ts` and `packages/design-system/tokens/assets/data/stackra/brand.json` — covers: FR-020, AC-012, P-013 — route: package — deps: T047 [STA-3199]
- [ ] T049 [US3] Render `packages/design-system/tokens/assets/public/themes/stackra/web.css`, `packages/design-system/tokens/assets/public/themes/stackra/native.css`, `packages/design-system/tokens/assets/public/themes/stackra-classic/web.css` and `packages/design-system/tokens/assets/public/themes/stackra-classic/native.css` — covers: FR-020, AC-012, P-013 — route: package — deps: T048 [STA-3199]
- [ ] T050 [US3] Re-check every preset built on `stackra` in `apps/playground/src/constants/brand-themes/brand-themes.constant.ts`; a preset that fails moves to the classic base — covers: FR-020, AC-012, AC-014 — route: frontend — deps: T049 [STA-3199]
- [ ] T051 [US3] The "Visual change" note with the two ways back in `.changeset/strata-default.md` — covers: FR-021, AC-012, P-013 — route: steward-changesets — deps: T050 [STA-3199]
- [ ] T052 Checkpoint: `pnpm verify` [STA-3199]

## Phase 9: Step 9, one look again (US5) [STA-3200]

**Goal**: in 0.36 the classic theme and the strata alias are gone.

**Independent Test**: no file outside changelogs imports either.

- [ ] T053 [US5] Remove `packages/design-system/tokens/src/core/constants/stackra-classic-theme.constant.ts`, `packages/design-system/tokens/assets/public/themes/stackra-classic/web.css`, `packages/design-system/tokens/assets/public/themes/stackra-classic/native.css` and the strata alias files, after `git grep -n "stackra-classic\|themes/strata"` finds no import — covers: FR-022, AC-013, P-014 — route: package — deps: T052 [STA-3200]
- [ ] T054 [US5] The removal note in `.changeset/strata-classic-removed.md` — covers: FR-022, AC-013, P-014 — route: steward-changesets — deps: T053 [STA-3200]
- [ ] T055 Checkpoint: `pnpm verify` [STA-3200]
