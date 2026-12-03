---
description: "Task list for STA-3125: the web TabBar as a floating pill on mobile web"
---

# Tasks: the web TabBar as a floating pill on mobile web

**Input**: Design documents from `.agents/specs/sta-3125-web-tab-bar-floating-pill/`

**Prerequisites**: plan.md (required), spec.md (required). The owner approved the spec and plan on 2026-12-03,
with choices A, B and C as recommended (spec.md, Assumptions).

## Read before you start

- Read spec.md and plan.md in full. plan.md, section C2, is the design of the component: follow it line by line.
- Work only in the worktree `.claude/worktrees/STA-3125-tab-bar-pill`, on branch
  `figentra/sta-3125-tabbar-a-floating-glass-pill-on-mobile-web`.
- Nothing installs, builds, tests, formats or generates on this workstation (AGENTS.md, "Tests run later"). Do not
  run `pnpm`, `mise exec`, `npx`, a formatter or a linter. The git hooks run the formatter check on commit; if it
  fails, fix the file by hand (print width 100) and commit again. Never `--no-verify`, never `LEFTHOOK=0`.
- Every size, radius, duration and z-index comes from the theme: scale steps (`h-15.5`, `w-22`, `inset-x-5`) or
  variables (`text-(length:--text-3xs)`, `rounded-[var(--radius-pill)]`). An arbitrary `[62px]` or `[0.625rem]`
  fails `stackra/no-literal-length`. No `backdrop-filter` or `backdrop-*` utility anywhere (ADR 0320 decision 11).
- Every new or changed source file keeps the repository's "Stackra file contract" header (Purpose, Boundary, Runtime,
  Governing contract). Add `STA-3125` and, where the file follows them, ADR 0317 (as amended on 2026-12-03), ADR 0320
  and ADR 0501 to "Governing contract".
- Tests carry `@covers sta-3125:FR-###` and `sta-3125:AC-###` tags (spec-trace refuses an id no test covers).
- Tick a task (`[x]`) in this file in the same commit as its work. Commits are Conventional Commits ending in
  `Refs: STA-3125`.

## Rules (checked by `pnpm spec:gate tasks <tasks.md>`)

- Line format: `- [ ] T012 [P] [US1] <description> in <path> — covers: FR-003, P-002 — route: spec-task — deps: T010`
- Every task covers an acceptance criterion and names its files in backticks; every FR and AC is covered.
- The sub-bullets under a task are its instructions and its "done when"; they are not tasks.

## Phase 1: Setup

- [x] T001 Add the `TabBarVariant` enum in `packages/design-system/ui/src/contracts/enums/tab-bar-variant.enum.ts` and export it from `packages/design-system/ui/src/contracts/index.ts` — covers: FR-001, AC-001, AC-002, P-001 — route: contract
  - Copy the shape of `sidebar-variant.enum.ts`: a file contract header, then the two declarations of plan.md
    C1, `TabBarVariant` as a frozen tuple of `"floating"` and `"docked"` and its element type. Purpose line: "the looks of the web TabBar: `floating` is a pill clear of the screen edges, the
    current tab on a lozenge; `docked` is the full-width bar with a top rule".
  - Export it in `src/contracts/index.ts` next to `SidebarVariant` (line 81), in the same style. Export it from no
    other entry (one entry per symbol, `.agents/rules/module-boundary.md` rule 5).
  - Done when: the file exists with its header, and `contracts/index.ts` exports `TabBarVariant` once.

## Phase 2: User Story 1 - Mobile web looks like the phone app (Priority: P1)

**Goal**: the web `TabBar` is a floating pill by default, as plan.md C2 describes.

**Independent Test**: `tab-bar.test.tsx` (on the box) and `tab-bar.e2e.test.ts` (on the box).

- [x] T002 [US1] Write the unit tests first in `packages/design-system/ui/src/react/tab-bar/__tests__/tab-bar.test.tsx` — covers: FR-001, FR-003, FR-004, FR-005, FR-007, FR-008, AC-001, AC-002, AC-005, AC-006, P-001, P-003, P-005, P-007 — route: tests — deps: T001
  - Keep the existing case. Add cases, each with its `@covers` comment:
  - no `variant`: the `nav` has `data-variant="floating"`, the class `material-role-tab-bar`, and no `border-t`
    (AC-001, FR-005);
  - `variant="docked"` with `position="fixed"`: the `nav` has `border-t`, `border-separator`, `fixed`, `inset-x-0` and
    `bottom-0` (AC-002);
  - the current tab: one `aria-hidden` lozenge inside its link has `bg-accent-soft`; the link has
    `aria-current="page"` and its label has `font-semibold` (AC-005, FR-003);
  - no link and no label in either variant has the class `text-muted` (AC-005, NFR-002);
  - no link carries `material-role-tab-bar` or `data-pressed` at rest (FR-005);
  - the label has `text-(length:--text-3xs)` and the icon box `size-6` (FR-004);
  - `position="fixed"`: exactly one `aria-hidden` sibling block after the `nav`, with `md:hidden`, that
    `getByRole` does not find; `position="static"`: no such block (AC-006, FR-007);
  - the names stay "Orders, 3" and "Home" in both variants (FR-008).
  - Add `STA-3125` to the file contract's "Governing contract" line.
  - Done when: the cases are written against the class names of plan.md C2. They fail until T004; they run on the box.
- [x] T003 [US1] Add `variant` to `packages/design-system/ui/src/react/tab-bar/tab-bar.props.ts` — covers: FR-001, AC-001 — route: frontend — deps: T001
  - Add `readonly variant?: TabBarVariant | undefined;` with the doc comment of plan.md C2, between `position` and
    `className`. Import the type from `#contracts/enums/tab-bar-variant.enum`.
  - Update the file contract: Purpose mentions the look; Governing contract adds ADR 0317 (as amended on 2026-12-03)
    and STA-3125.
  - Done when: the type compiles by reading (no typecheck runs here) and matches plan.md C2.
- [x] T004 [US1] Build the floating look and the spacer in `packages/design-system/ui/src/react/tab-bar/tab-bar.tsx` — covers: FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-009, P-002, P-004, P-006, P-008 — route: frontend — deps: T002, T003
  - Default `variant = "floating"`. Put `data-variant={variant}` and `data-position={position}` on the `nav`.
  - `docked`: keep lines 34-35 and the tab classes of today exactly, except that a tab that is not current uses
    `text-foreground` (not `text-muted`) and keeps `hover:text-foreground`.
  - `floating`: follow plan.md C2 "Behaviour" for the root, the row, the tab, the lozenge, focus, content and badge.
    Use the constant `FLOAT_BOTTOM` exactly as plan.md C2 writes it. The pill has no `border-t` and no safe-area
    padding inside it.
  - Spacer, both variants, only when `position === "fixed"`: render the `nav` and then an empty
    `<div aria-hidden className="... md:hidden" />` (return a fragment). Floating height:
    `h-[calc(var(--spacing)*17.5+max(var(--spacing)*5,var(--safe-area-bottom)-var(--spacing)*3.5))]` (62 px, the
    offset, an 8 px gap). Docked height: `h-[calc(var(--spacing)*14+var(--safe-area-bottom))]`.
  - Lozenge: a `span` with `aria-hidden`, absolutely placed inside the `Link` (`relative` on the link), behind the
    icon and label (put it first in the link and give the icon and label `relative`). The focus ring sits on the
    lozenge through `group-data-[focus-visible]:` utilities on the lozenge, with the link's own outline off.
  - Never put `material-role-tab-bar` or `data-pressed` on a tab (`web.css:1594` scales a pressed material surface).
  - Update the file contract: Purpose describes both looks; Boundary keeps "each tab is at least 56 px high" and adds
    the spacer; Governing contract adds ADR 0317 (as amended on 2026-12-03), ADR 0320 (decisions 4, 8 and 11), ADR
    0501 (section 9) and STA-3125. Replace the comment on line 33 with one that names the role and both families.
  - Done when: every bullet of plan.md C2 "Behaviour" is in the code, and the unit cases of T002 would pass by reading.
- [x] T005 [US1] Add the `three` and `fixed` demos and fit `main` in `apps/playground/src/demos/free/tab-bar/three.tsx`, `apps/playground/src/demos/free/tab-bar/fixed.tsx`, `apps/playground/src/demos/free/tab-bar/main.tsx`, `apps/playground/src/demos/free/tab-bar/tab-bar-keys.constant.ts`, `apps/playground/assets/lang/en/tab_bar.json` and `apps/playground/assets/lang/ar/tab_bar.json` — covers: FR-002, AC-003, AC-004 — route: frontend — deps: T004
  - Copy the shape of `main.tsx` (file contract, `useCatalogueText(MESSAGES.en)`, `TAB_BAR_KEYS`, `Icons`).
  - `three.tsx`: `position="static"`, three tabs (home, orders with `badge: 3`, alerts), home current, label key
    `three.label` = "Store" (en) and "المتجر" (ar).
  - `fixed.tsx`: `position="fixed"`, the same three tabs, label "Phone navigation" (en) and "تنقل الجوال" (ar). It
    shows only below `md`; this is the demo the e2e test measures at a phone viewport. Do not wrap it in an element
    with `transform`, `filter` or `contain`, or `fixed` stops being relative to the viewport.
  - `main.tsx`: remove `className="w-full max-w-md"`, so the pill hugs its tabs.
  - Keys: add `three` and `fixed` (each `label`, `home`, `orders`, `alerts`) to `TAB_BAR_KEYS`, and the words to both
    `tab_bar.json` catalogues (copy the Arabic words of the `arabic` block for home, orders and alerts).
  - Every `nav` on the route must keep a distinct name (axe `landmark-unique`).
  - Done when: the three files and both catalogues hold the new keys and words.
- [x] T006 [US1] Write the e2e test in `apps/playground/e2e/__tests__/tab-bar.e2e.test.ts` — covers: FR-002, FR-006, FR-008, AC-003, AC-004, AC-007, AC-008, AC-009, P-002, P-006, P-008 — route: tests — deps: T005
  - Copy the header and helpers of `sidebar.e2e.test.ts` and `playground.e2e.test.ts` (`example`, `visit`,
    `expectNoAxeFindings`, `MaterialMode` from `@stackra/tokens`). Open `/tab-bar?scheme=<s>&locale=<l>`, and add
    `&material=<mode>` for the material loop.
  - AC-003: viewport 402 by 874; the `nav` named "Phone navigation" is 272 px wide (±1) and 62 px high (±1), its
    left and right gaps to the viewport are equal (±1), and the viewport height less its bottom is 20 px (±1;
    Chromium's safe-area inset is 0).
  - AC-004: at 320, 360 and 402 px wide, in the `main` example (five tabs): the pill is at least 20 px from each
    side of the viewport, and every link is at least 56 px high and 24 px wide.
  - AC-007: `locale=ar`, the `arabic` example: the first link's box is right of the last link's box.
  - AC-008: axe finds nothing on the route in `solid`, `frosted`, `glass` and `liquid`, light and dark, en and ar.
  - AC-009: `page.emulateMedia({ forcedColors: "active" })`: the pill's computed `border-top-width` is at least 1 px,
    and so is the current lozenge's.
  - Reduced transparency (spec FR-005): with `material=glass`, emulate `prefers-reduced-transparency: reduce` through
    the DevTools protocol as `playground.e2e.test.ts` does at line 344, and expect the pill's background alpha to be 1.
  - Done when: the file is written; it runs on the box.

## Phase 3: User Story 2 - An app keeps the edge-to-edge bar (Priority: P2)

**Goal**: `variant="docked"` gives the earlier bar.

**Independent Test**: the docked case of T002 and the `docked` demo.

- [x] T007 [US2] Add the `docked` demo in `apps/playground/src/demos/free/tab-bar/docked.tsx`, `apps/playground/src/demos/free/tab-bar/tab-bar-keys.constant.ts`, `apps/playground/assets/lang/en/tab_bar.json` and `apps/playground/assets/lang/ar/tab_bar.json` — covers: FR-001, AC-002 — route: frontend — deps: T005
  - `variant="docked"`, `position="static"`, `className="w-full max-w-md"`, the five tabs of `main`, label "Docked
    bar" (en) and "شريط مثبّت" (ar), keys `docked.*`.
  - Done when: the demo and its words exist.

## Phase 4: User Story 3 - The page ends above the bar (Priority: P2)

**Goal**: a fixed bar clears its own space; apps that scroll elsewhere know what to do.

**Independent Test**: the spacer cases of T002. The playground cannot put a bar at the end of a page (its demos sit
in cards mid-page), so the end-of-page check of spec User Story 3 is made by hand on the box: in Safari on the iOS
26.5 simulator, on a page whose last element is the fixed `TabBar` (SC-004).

- [x] T008 [US3] Document the clearance in `packages/design-system/ui/README.md` — covers: FR-007, FR-009, AC-006, AC-010 — route: steward-docs — deps: T004
  - Replace lines 430-431 ("(native only) `TabBar` … has no web form …") with: `Screen` and `NavigationHeader` are the
    adapted forms for a screen outside the shell. `TabBar` exists on both runtimes: on the web it lists the first five
    items below `md`, a floating pill by default (`variant="docked"` keeps the full-width bar), and a fixed bar renders
    a hidden block of its height so a page that scrolls the document ends above it.
  - Add: a page that scrolls inside its own container (for example `AppShell isEmbedded`) pads its end itself, and
    an app sets `scroll-padding-block-end` on its scroller to the same height so a focused link is never hidden
    under the bar (WCAG 2.2 SC 2.4.11). For `env(safe-area-inset-bottom)` to apply, the page's viewport meta needs
    `viewport-fit=cover`.
  - Done when: no README line says `TabBar` has no web form, and the three notes are there.

## Phase 5: Polish

- [x] T009 [P] Correct the records in `packages/design-system/ui/src/contracts/types/tab-bar-contract-props.type.ts` and `packages/design-system/ui/src/native/tab-bar/tab-bar.tsx` — covers: FR-009, FR-010, AC-010, P-009, P-010 — route: contract
  - The contract: replace the header with plan.md C3's text, with "as amended on the approval date" written as "as
    amended on 2026-12-03". Keep "Governing contract" and add STA-3125. The interface does not change.
  - The native header: replace "It has no web form (the web shell uses the Sidebar)." with "The web form is a separate
    implementation (`react/tab-bar`), a floating pill by default (ADR 0317 as amended on 2026-12-03); this bar takes
    no `variant`." Change nothing else in the native file (FR-010).
  - Done when: `git grep -n "no web form" packages/design-system` prints nothing.
- [x] T010 [P] Update the registry entry and its words in `packages/design-system/showcase/src/registry/components/free/tab-bar.ts`, `packages/design-system/showcase/assets/lang/en/showcase.json` and `packages/design-system/showcase/assets/lang/ar/showcase.json` — covers: FR-001, FR-002, AC-008 — route: frontend — deps: T005, T007
  - The entry: as plan.md C4, plus `{ id: "fixed", platforms: ["react"] }` after `three`. Add STA-3125 to its header.
  - en `showcase.json`: line 1319 description "A floating pill of up to five main destinations for phones and mobile
    web, with badges."; line 8588 tags "Five tabs · Floating pill · Badges · Safe area"; line 8589 what "A floating
    bar of up to five main destinations."; demo titles under `tab_bar` (near line 4926): `three` "Three tabs",
    `fixed` "At phone width", `docked` "Docked bar".
  - ar `showcase.json`, the same keys, each string on one line:
    - description: "شريط عائم لخمس وجهات رئيسية كحد أقصى للجوال وويب الجوال، مع شارات."
    - tags: "خمسة تبويبات · شريط عائم · شارات · المنطقة الآمنة"
    - what: "شريط عائم لخمس وجهات رئيسية كحد أقصى."
    - titles: `three` "ثلاثة تبويبات", `fixed` "بعرض الجوال", `docked` "شريط مثبّت"
  - Done when: the entry and both catalogues hold the new examples and words.
- [ ] T011 Regenerate the showcase output in `packages/design-system/showcase/api/react/free/tab-bar.json`, `packages/design-system/showcase/api/index.json`, `packages/design-system/showcase/search/index.json` and `packages/design-system/showcase/assets/lang/en/api.json` — covers: FR-001, AC-008 — route: codegen-drift — deps: T003, T010
  - This needs `pnpm --filter @stackra/showcase gen`, which cannot run on this workstation. Do not hand-edit these
    files: each holds a hash of its content that only the generator writes, and `gen:check` refuses a hand edit.
  - Instead: leave this task unticked, and put this line in the pull request body:
    `Needs testing: pnpm --filter @stackra/showcase gen, commit its output, then pnpm verify`.
    The tester lane runs it on the box and ticks it.
  - Done when (on the box): `gen:check` passes and the regenerated files are committed.
- [x] T012 [P] Apply the ADR 0317 amendment in `apps/docs/src/docs/adr/0317-stackra-ui-wave-6-shell-and-routing-props-vocabulary.mdx` — covers: FR-009, AC-010 — route: adr
  - Copy the text in plan.md, section ADRs (inside the `text` fence), and insert it after the amendment of
    2026-10-28 (it ends at line 155) and before `## Supersedes and sources`. Replace every `<approval date>` with
    `2026-12-03`; leave no angle-bracket text (MDX reads it as a tag).
  - Change the front matter description to "Accepted · 2026-10-24 · amended 2026-10-28, 2026-12-03".
  - Do not edit decision 7 itself: an Accepted ADR's body changes only by amendment.
  - Done when: the section is there, dated 2026-12-03, and the formatter hook passes.
- [x] T013 [P] Write the changeset in `.changeset/ui-tab-bar-floating-pill.md` — covers: FR-001, AC-001, AC-002 — route: steward-changesets
  - Front matter `"@stackra/ui": minor`. Body: the web `TabBar` takes `variant` (`floating`, the default, or
    `docked`) and `TabBarVariant` is exported from `@stackra/ui/contracts`. **Behaviour change:** the default look is
    now a floating pill; pass `variant="docked"` for the earlier full-width bar. In both looks a tab that is not
    current is drawn in `foreground`, not `muted`. A fixed bar now renders a hidden block of its height.
  - Done when: the file exists.
- [x] T014 File the four follow-up issues named in `.agents/specs/sta-3125-web-tab-bar-floating-pill/plan.md` (Delegation and risk plan) — covers: EC-04, EC-05, EC-06, EC-07, AC-006 — route: linear
  - `pnpm linear` is a pnpm script and cannot run here. The lead session filed them (team STA, each related to
    STA-3125):
  - toast and `Fab` clear a fixed `TabBar` (it registers itself as the `Fab` does with `FLOATING_FABS`): STA-3127;
  - an `AppShell` tab bar slot that owns the clearance and `scroll-padding-block-end` (WCAG 2.2 SC 2.4.11): STA-3123
    (an existing issue that already asks for the shell's tab bar mode; a comment there adds the clearance and
    scroll-padding requirement, so no duplicate was filed);
  - the generated web entry (ADR 0295) sets `viewport-fit=cover`: STA-3128;
  - `TabBar` follows the shell's `collapseBelow` (the `md` to `lg` gap): STA-3129.
  - Done when: the four issue keys are written under this task.
- [ ] T015 Checkpoint: `pnpm verify`

## Left to the box and CI

- T015's `pnpm verify` (format, lint, typecheck, unit tests, build, validate, boundaries, knip), T011's generator, and
  the e2e test of T006 run on the box (`testbed run "core STA-3125" . "pnpm verify"`) after the merge, under the label
  `needs-testing` (AGENTS.md, "Tests run later").
- SC-004 is checked by hand in Safari on the iOS 26.5 simulator, as a page and as a home-screen app.
- `pnpm spec:gate` and `pnpm spec:trace` run at pre-push and in CI.
