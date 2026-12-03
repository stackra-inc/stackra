# Feature Specification: Strata, Stackra's own look, ported into @stackra/tokens and @stackra/ui

**Feature Branch**: `figentra/sta-3192-strata-look`

**Created**: 2026-12-03

**Status**: Planned

**Tier**: big

**Approver**: owner (brand and product: ADR 0502 decision 4)

**Linear**: STA-3192

**Linear project**: Stackra Design System 1.0

**Clarifications status**: complete

**Analyze**: —

**Input**: The owner looked at the design kit on 2026-12-03 and said it "feels like HeroUI style" and wants Stackra's own
identity. Strata is that look, prototyped in the design kit repository (`theme-lab/strata.css` at `5e9015f`) and
approved the same day with the recommended options. The owner then answered four questions with "yes to all four and
apply all recommendations" (Linear STA-3192): one decision record that changes the brand rules, native taking Strata's
colours, corners and motion now, opt-in in 0.34 and default in 0.35 with the classic theme removed in 0.36, and table
cells that wrap by default. This spec covers the whole port, in nine steps (STA-3192 to STA-3200, children of
STA-3171); ADR 0537 records the decision.

## Impact _(mandatory, answer every line before /flow-clarify completes)_

- **Apps touched**: apps/docs (ADR 0537, Notes on ADR 0319, 0463 and 0520, the ADR index; later the design system pages
  in English and Arabic); apps/playground (a Strata pick in step 4, the default in step 8); apps/mobile (takes Strata
  through `themes/stackra/native.css` in step 8)
- **Services touched**: none
- **Packages touched**: packages/design-system/tokens (the theme switch, the Strata theme, the line-look renderer, the
  classic theme); packages/design-system/ui (hook attributes, `data-type` from the column's existing `type`, the empty state
  media slot, the chart dither fill, the toolbar size); tools/scaffold templates read the default theme and need no
  change
- **Public contract change**: additive in 0.34 (`layout.look` on `ThemeLayout`, `STRATA_THEME`, `themes/strata/*`, new
  palette roles, new hook attributes, an empty state media slot, a chart fill option; the table needs no new column
  field, because `type` and `wrap` exist); a visual change of the default theme in 0.35 (`STACKRA_THEME` takes Strata's values); removal of
  `STACKRA_CLASSIC_THEME`, `STRATA_THEME` and their files in 0.36
- **Cross-service events**: none
- **Tenancy and data**: none
- **Security and privacy**: none (styles and component attributes only; no data, network or permission change)
- **Secrets**: none
- **ADR needed**: yes, ADR 0537 (`apps/docs/src/docs/adr/0537-stackra-strata-look.mdx`, proposed); it amends ADR 0463
  decision 1, ADR 0520 decision 3 and, for the line look, ADR 0319 decision 2. The number is reserved on its own branch
  `adr/0537-stackra-strata-look` and must land on main first
- **New dependencies**: none
- **Deploy modes**: same in all three
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: every `@stackra/ui` component under a theme with the line look; the playground; the mobile app after
  step 8
- **Docs to update**: apps/docs/src/docs/adr/0537-stackra-strata-look.mdx, apps/docs/src/docs/adr/index.mdx,
  apps/docs/src/docs/adr/0319-stackra-brand-steel-blue-accent-and-glass-buttons.mdx,
  apps/docs/src/docs/adr/0463-stackra-brand-neutral-steel-accent.mdx,
  apps/docs/src/docs/adr/0520-stackra-champagne-core-for-the-engine.mdx (step 1);
  apps/docs/src/docs/design-system.mdx and apps/docs/src/docs/design-system.ar.mdx, packages/design-system/tokens/README.md
  (steps 4 and 8)
- **Lane**: full
- **Change risk**: R2 (a public contract and a UI surface in two packages; the default flip in step 8 changes every app on
  the default theme)

## Discovery _(mandatory, before the requirements)_

- **Current behaviour**: the stackra theme recolours HeroUI's own look. `focus` is the steel accent and `accent-soft` a
  steel tint (SRC-004); the champagne core sits in `palette` and is drawn only by Button `variant="core"`, Heading and
  Text `tone="core"` and the dot loader (SRC-005); `.button--core` reads `var(--core-strong, var(--accent))` and its
  hover, pressed and foreground twins (SRC-008); the renderer makes every radio and switch round, "a radio and a switch
  stay round in every brand", and the on switch is the accent (SRC-008); quiet buttons are glass and primary and danger
  are solid (SRC-006). The theme test pins `focus` to the steel set (`STEEL_ACCENT`) and freezes every colour (SRC-009).
- **Topology**: themes are constants in `packages/design-system/tokens/src/core/constants/` rendered by
  `render-web-css.function.ts` and `render-native-css.function.ts` into `assets/public/themes/<name>/{web,native}.css`,
  exported through the wildcard `./themes/*` (SRC-008, SRC-010). The theme schema is in
  `packages/design-system/tokens/src/contracts/types/` (`theme.type.ts`, `theme-layout.type.ts`); `ThemeColors` is keyed
  by the fixed `ColorRole` list, so a new role goes in `palette` (SRC-010). Components are thin wrappers in
  `packages/design-system/ui/src/react/` and `src/native/` (SRC-011).
- **Dependencies**: none new. The playground's end-to-end and axe suites (`apps/playground/e2e/__tests__/`) and the
  theme checks (`checkTheme`, the contrast pair constants) run on the box, never on a workstation (SRC-012).
- **Ownership**: the owner approves brand and look decisions (ADR 0502 decision 4); figentra/brand rules are the owner's
  and the brand session's (SRC-007); the design-system packages are this repository's.
- **Constraints already decided**: ADR 0302 and 0303 (thin wrappers, theming through `@stackra/tokens`), ADR 0319, 0463
  and 0520 (the brand colours, amended here), ADR 0501 (the theme schema and motion), ADR 0502 (tiers and stops),
  ADR 0291 and `.agents/rules/third-party-sources.md` rule 4 (one `ORIGIN.md` line for a first-party port) (SRC-004 to
  SRC-006, SRC-013).

### Sources

- **SRC-001**: Linear STA-3192, the owner's comment of 2026-12-03 ("yes to all four and apply all recommendations") and
  STA-3171; the nine step issues STA-3192 to STA-3200 (FR-001 to FR-023)
- **SRC-002**: the design kit repository, `theme-lab/strata.css` and `theme-lab/README.md` at `5e9015f`: the values, the
  component rules, the measured contrast, selector and focus checks, "What CSS alone could not do" (FR-002 to FR-019)
- **SRC-003**: ADR 0537, `apps/docs/src/docs/adr/0537-stackra-strata-look.mdx` (FR-001 to FR-023)
- **SRC-004**: ADR 0463 decision 1 (`focus` is the accent; the steel soft accent) (FR-001, FR-010)
- **SRC-005**: ADR 0520 decisions 1 to 4 (the six core roles, never retuned; product UI controls keep the accent) (FR-001,
  FR-008, FR-010)
- **SRC-006**: ADR 0319 decision 2 (glass quiet buttons; primary and danger solid) (FR-001, FR-012)
- **SRC-007**: figentra/brand `.workflow/rules.md` §31, §39 and §40 at `56159e0c` (FR-001, FR-017 to FR-019)
- **SRC-008**: `packages/design-system/tokens/src/core/functions/render-web-css.function.ts` on `origin/main`
  (`ebc2e42fc`): `componentsLayer` (lines 68 to 89), `.button--core` (220 to 225), `selectionControlRules` and its
  comment (236 to 251), `structureRules` (348 to 387) (FR-005 to FR-008, FR-012, FR-014)
- **SRC-009**: `packages/design-system/tokens/src/core/constants/__tests__/stackra-theme.constant.test.ts`: `STEEL_ACCENT`
  (lines 47 to 54), the frozen snapshot (223), the steel test (288), the champagne core test (329) (FR-010, FR-020)
- **SRC-010**: `packages/design-system/tokens/src/core/constants/stackra-theme.constant.ts` (`focus: ACCENT` at 85, the
  dark backdrop at 87, `palette` from 89, the `label` type style at 201, `touchTarget: "24px"` at 323),
  `src/contracts/types/theme-layout.type.ts`, `theme-colors.type.ts`, and `package.json` (`./themes/*`, version 0.33.1)
  (FR-005, FR-009 to FR-011, FR-020 to FR-022)
- **SRC-011**: `packages/design-system/ui/src/react/` (`stat/stat.tsx`, `kpi-group/kpi-group.tsx`,
  `sidebar/sidebar-group.tsx`, `sidebar/sidebar-menu-item.tsx`, `avatar/avatar.tsx`, `badge/badge.tsx`,
  `data-table/data-table.tsx`, `tabs/tabs.tsx`, `filter-bar/filter-bar.tsx`, `empty-state/`, `state-layout/`, `chart/`,
  `progress-bar/progress-bar.tsx`, `dither-art/dither-art.tsx`) and
  `packages/design-system/ui/src/contracts/enums/dither-pattern.enum.ts` (line 14, `"strata"`) (FR-002 to FR-004,
  FR-016 to FR-019)
- **SRC-012**: `AGENTS.md` ("Tests run later"; nothing installs or tests on a workstation) and the playground's
  `apps/playground/e2e/__tests__/` (FR-006, FR-007, FR-015)
- **SRC-013**: ADR 0291 decision 4 and `.agents/rules/third-party-sources.md` rule 4 (FR-009)
- **SRC-014**: Academorix (`products/academorix-deploy` at `98b8bc0efd`): `apps/console/src/stackra-bridge.css`,
  `pnpm-workspace.yaml` lines 394 and 395, `tools/codemods/stackra-ui/theme-bridge.test.mjs` (FR-023)
- **SRC-015**: the consumers of the default theme in this repository: `apps/playground/src/styles/app.css`,
  `apps/mobile/src/global.css`, `tools/scaffold/templates/apps/console/src/styles/app.css`,
  `tools/scaffold/templates/apps/mobile/src/styles/global.css` (FR-020, FR-021)
- **SRC-016**: `packages/design-system/ui/src/contracts/types/table-column.type.ts` (`wrap?: boolean`: "True to wrap long
  cell text onto more lines, false to cut it with an ellipsis; left out, the browser decides") and
  `collection-column.type.ts` (`type?: RuleFieldType`: `text`, `number`, `choice`, `date`, `boolean`) (FR-004, FR-015)

## Glossary _(full lane)_

- **Strata**: the look ADR 0537 records; also the name of the opt-in theme in 0.34 and its alias in 0.35.
- **Line look**: `layout.look: "line"`, the component rules that draw hairlines instead of fills.
- **Filled look**: `layout.look: "filled"`, today's component rules; the default.
- **Ground**: the page background; in Strata's dark mode it is true black, `oklch(0 0 0)`.
- **Hairline**: the `border` role, a decorative one-pixel line; a control that must be found by its edge uses
  `field-border` instead.
- **The core**: the champagne roles of ADR 0520 (`core`, `core-strong`, hover, pressed, soft, foreground).
- **Action roles**: the new palette roles `action`, `action-hover`, `action-pressed` and `action-foreground`, the main
  action's colours.
- **Classic theme**: today's stackra look, kept for one release as `STACKRA_CLASSIC_THEME` and
  `themes/stackra-classic/*`.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - The decision is recorded and the brand agrees (Priority: P1)

The owner reads one record that says what Strata is, what it changes in the brand rules, and how it is delivered, and
approves it before any colour changes in the library.

**Why this priority**: two accepted decisions (ADR 0463, ADR 0520) and the brand rules forbid what Strata does; nothing
can merge until they are amended.

**Independent Test**: the spec gate passes at each stage, ADR 0537 is in `numbers.yaml` and the index, and the amended
pages carry dated Notes.

**Acceptance Scenarios**:

1. **Given** ADR 0537 is proposed, **When** the owner approves the spec and then the plan, **Then** the approvals are
   recorded as "Approved by" lines and the ADR is accepted.

---

### User Story 2 - An app opts into Strata in 0.34 (Priority: P1)

An app changes one import (`themes/strata/web.css`) or builds on `STRATA_THEME` and draws in Strata, light and dark,
English and Arabic, on the web and on native.

**Why this priority**: the owner sees Strata running in the playground before it becomes the default.

**Independent Test**: the playground's Strata pick passes the end-to-end and axe suites in light, dark, English and
Arabic, at 200% text, under reduced motion and with a coarse pointer.

**Acceptance Scenarios**:

1. **Given** an app on 0.34, **When** it imports `@stackra/tokens/themes/strata/web.css`, **Then** its components draw
   the line look with Strata's colours, and every contrast pair of ADR 0537 decision 3 holds.
2. **Given** an app on 0.34 that does not opt in, **When** it renders, **Then** it looks exactly as on 0.33.1 apart from
   44 px controls under a coarse pointer.

---

### User Story 3 - Strata becomes the default in 0.35, with a way back for one release (Priority: P2)

Every app on the default theme draws in Strata after the upgrade; an app that is not ready imports the classic theme.

**Why this priority**: it is the visible change, and it follows the owner's look at the playground.

**Independent Test**: on 0.35, `themes/stackra/web.css` equals `themes/strata/web.css`, `themes/stackra-classic/web.css`
equals 0.34's `themes/stackra/web.css`, and the release note names both ways back.

**Acceptance Scenarios**:

1. **Given** an app on 0.35 that imports `themes/stackra/web.css`, **When** it renders, **Then** it draws Strata.
2. **Given** the same app, **When** it imports `themes/stackra-classic/web.css` instead, **Then** it draws the 0.34
   stackra look.

---

### User Story 4 - Dither is the one ornament (Priority: P2)

An empty state and an area chart carry the brand's dither, which is never behind text and stands still under reduced
motion.

**Why this priority**: it completes the look; it can land before or after the default flip.

**Independent Test**: the empty state and chart pages of the playground under Strata, with and without reduced motion.

**Acceptance Scenarios**:

1. **Given** the line look and an `EmptyState` with no media, **When** it renders, **Then** a 280 by 112 px dither tile
   sits above the title and is hidden from assistive technology.

---

### User Story 5 - One look again in 0.36 (Priority: P3)

The classic theme and the `strata` alias are removed one release after the flip.

**Why this priority**: housekeeping after the change has settled.

**Independent Test**: `git grep -n "stackra-classic\|themes/strata"` finds nothing outside changelogs.

**Acceptance Scenarios**:

1. **Given** 0.36, **When** an app imports `themes/stackra-classic/web.css`, **Then** the import fails, and the release
   note said so.

---

### Edge Cases

- **EC-01**: Strata's dark field background is transparent; its contrast is checked over each surface it can sit on
  (`painted-colour.function.ts`), not over nothing.
- **EC-02**: on a true black ground a shadow does not show; dark overlays carry a ring one step brighter than a
  hairline, and the dark backdrop must be darker than the page it dims.
- **EC-03**: type styles are px and do not follow the root font size; at 200% text Strata's 13 px interface text must
  still fit its controls, so heights are `min-height`.
- **EC-04**: a tenant theme document or brand preset built on `stackra` changes in 0.35 unless it pins the classic base.
- **EC-05**: a theme sets `layout.look: "filled"` on Strata's colours; it gets filled controls in Strata's colours,
  which is not the old look.
- **EC-06**: under `prefers-contrast: more` and `forced-colors: active`, hairlines must stay visible (the system colour
  draws them) and the focus ring must not depend on colour alone.
- **EC-07**: in right to left, the selected markers sit on the inline start and amounts keep their order (`MoneyValue`
  isolates them in `<bdi>`).
- **EC-08**: Arabic text takes no uppercase and the Arabic face for mono labels; the rule follows the language, not the
  direction.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: THE decision record ADR 0537 SHALL state Strata's six rules, its colour, contrast, shape, type and motion
  values, the line look rules, the new palette roles, the theme switch, the delivery as a theme, the timing and the
  theme name, and THE ADR pages 0463, 0520 and 0319 SHALL each carry a dated Note naming what 0537 amends. Sources:
  SRC-001, SRC-003, SRC-004, SRC-005, SRC-006, SRC-007
- **FR-002**: WHEN `Stat`, `KpiGroup`, `SidebarGroup` or `SidebarMenuItem` renders THE component SHALL mark its label,
  value, group label and active marker with the `data-slot` names `stat-label`, `stat-value`, `kpi-group`,
  `sidebar-group-label` and `sidebar-menu-marker`. Sources: SRC-002, SRC-011
- **FR-003**: WHEN `Avatar` renders with `shape="square"` THE component SHALL set `data-shape="square"`, and WHEN `Badge`
  renders with no label THE component SHALL set `data-dot`. Sources: SRC-002, SRC-011
- **FR-004**: WHEN `DataTable` renders a cell THE table SHALL set `data-type` to its column's existing `type` (`text`,
  `number`, `choice`, `date` or `boolean`; `text` when the column sets none), with no new column field for it. Sources:
  SRC-002, SRC-011, SRC-016
- **FR-005**: THE theme schema SHALL accept `layout.look` of `"filled"` or `"line"`, default `"filled"`, and
  `defineTheme`, `parseThemeJson` and `deriveTheme` SHALL carry it through unchanged. Sources: SRC-008, SRC-010
- **FR-006**: WHERE a theme's `layout.look` is `"filled"` THE web stylesheet SHALL contain no line-look rule. Sources:
  SRC-008, SRC-012
- **FR-007**: WHILE the pointer is coarse THE web stylesheet of every theme SHALL size buttons, icon buttons and fields to
  at least 44 px. Sources: SRC-002, SRC-012
- **FR-008**: THE `.button--core` rule SHALL read the `action`, `action-hover`, `action-pressed` and `action-foreground`
  roles first, then the core roles, then the accent, so a theme without action roles draws as on 0.33.1. Sources:
  SRC-005, SRC-008
- **FR-009**: THE `@stackra/tokens` package SHALL ship `STRATA_THEME` with the values of ADR 0537 decisions 2, 4 and 6
  and `layout.look: "line"`, rendered to `themes/strata/web.css` and `themes/strata/native.css`, with one `ORIGIN.md`
  line naming the design kit repository and commit `5e9015f`. Sources: SRC-002, SRC-010, SRC-013
- **FR-010**: THE Strata theme SHALL define `label-foreground` and the four action roles in `palette`, SHALL set `focus`
  to `core-strong` and `accent-soft` and `selection` to neutral surfaces, and SHALL keep the six core roles at ADR 0520's
  values. Sources: SRC-004, SRC-005, SRC-009, SRC-010
- **FR-011**: WHEN the native stylesheet is rendered from the Strata theme THE stylesheet SHALL take Strata's colours,
  corner radii and motion and SHALL keep the stackra theme's native type sizes, control heights and touch target.
  Sources: SRC-001, SRC-010
- **FR-012**: WHERE `layout.look` is `"line"` THE web stylesheet SHALL draw the button ladder with an outlined danger
  button and `core` as the only solid, hairline fields, a square checkbox and a square switch with a `core-strong`
  checked fill, square chips and badges with collapsed chip variants and a square status dot, and keyboard hints in
  mono, and SHALL keep the focus ring on every button variant. Sources: SRC-002, SRC-006, SRC-008
- **FR-013**: WHERE `layout.look` is `"line"` THE web stylesheet SHALL set column headings, overline labels, KPI labels
  and menu section headers in the `label` type style, uppercase at 0.04em, and SHALL set them in the Arabic face with no
  uppercase for text whose language is Arabic. Sources: SRC-002, SRC-010
- **FR-014**: WHERE `layout.look` is `"line"` THE web stylesheet SHALL draw tabs with a `core-strong` underline marker,
  tables with a hairline frame, 32 px rows, mono id, number and date cells and a selected-row line on the inline start,
  cards as a ring, the KPI band as one hairline surface, the sidebar and app header on the ground behind a hairline, 28
  px menu items, and overlays with a flat fill, one hairline and no blur. Sources: SRC-002, SRC-008
- **FR-015**: WHERE `layout.look` is `"line"` THE cells of a column whose `wrap` is left out or `true` SHALL wrap their
  text onto more lines, and THE cells of a column whose `wrap` is `false` SHALL keep one line and cut with an ellipsis.
  Sources: SRC-001, SRC-002, SRC-012, SRC-016
- **FR-016**: THE `FilterBar` and the data view toolbar SHALL use the small control size, so the search field and the
  buttons share one height. Sources: SRC-002, SRC-011
- **FR-017**: WHEN `EmptyState` or `StateLayout` receives media THE component SHALL draw it above the title, and WHERE
  the line look is active and no media is given THE component SHALL draw a dither tile of 280 by 112 px with 4 px cells.
  Sources: SRC-002, SRC-007, SRC-011
- **FR-018**: WHEN an area chart is given the dither fill THE chart SHALL fill the area with the dither field drawn into
  an SVG pattern. Sources: SRC-002, SRC-007, SRC-011
- **FR-019**: THE dither art SHALL be hidden from assistive technology unless it carries a label, SHALL never sit behind
  text, and SHALL draw one still frame under reduced motion. Sources: SRC-002, SRC-007, SRC-011
- **FR-020**: WHEN 0.35 is released THE package SHALL give `STACKRA_THEME` Strata's values, SHALL ship
  `STACKRA_CLASSIC_THEME` and `themes/stackra-classic/{web,native}.css` with 0.34's stackra values, and SHALL keep
  `themes/strata/*` equal to `themes/stackra/*`. Sources: SRC-001, SRC-009, SRC-010, SRC-015
- **FR-021**: WHEN 0.35 is released THE release note SHALL be headed "Visual change" and SHALL name the two ways to keep
  the old look: importing `themes/stackra-classic/web.css` and building on `STACKRA_CLASSIC_THEME`. Sources: SRC-001,
  SRC-015
- **FR-022**: WHEN 0.36 is released THE package SHALL no longer ship `themes/stackra-classic/*`, `themes/strata/*`,
  `STACKRA_CLASSIC_THEME` or `STRATA_THEME`, and no file outside changelogs SHALL import them. Sources: SRC-001, SRC-010
- **FR-023**: THE `@stackra/ui` components SHALL read no CSS variable that 0.33.1 does not read, so Academorix's bridge
  test stays green on an upgrade. Sources: SRC-014

### Non-functional Requirements

- **NFR-001**: THE Strata theme SHALL hold text at 4.5:1 or more and `field-border`, `focus` and status graphics at 3:1
  or more against `background`, `surface`, `surface-secondary`, `surface-tertiary` and `overlay`, in light and dark.
  Sources: SRC-002, SRC-003
- **NFR-002**: WHILE text is at 200% THE controls, table rows and tags SHALL show their full label with no clipped line.
  Sources: SRC-002
- **NFR-003**: WHILE `prefers-reduced-motion: reduce` is set THE Strata stylesheet SHALL end every transition and
  animation (duration 0.01 ms or less), and the dither SHALL stand still. Sources: SRC-002, SRC-007
- **NFR-004**: THE Strata motion steps SHALL last 120 to 160 ms with no overshoot. Sources: SRC-002, SRC-003
- **NFR-005**: WHEN a keyboard user moves focus THE focused control SHALL show a ring in `focus`, 2 px, on every stop of
  the playground's composed screen. Sources: SRC-002
- **NFR-006**: THE port SHALL add no runtime dependency. Sources: SRC-010

### Key Entities _(include if feature involves data)_

- **Theme**: `@stackra/tokens`' `Theme`, gaining `layout.look`; Strata is one value of it.
- **Column definition**: the `DataTable` column contract (`TableColumn`, `CollectionColumn`), unchanged: its `type` gives
  the cell's `data-type` and its `wrap` the per-column truncation.

## Acceptance criteria _(mandatory for a tiered spec, ADR 0502)_

- **AC-001**: THE repository SHALL register ADR 0537 in `apps/docs/adr/numbers.yaml`, list it in the ADR index, and
  carry a dated Note naming 0537 on ADR 0319, 0463 and 0520.
- **AC-002**: WHEN a component that gained a hook attribute renders under the filled look THE playground's end-to-end
  and axe suites SHALL pass unchanged, and a unit test SHALL assert each new attribute.
- **AC-003**: WHEN the stackra theme is rendered after step 3 THE `themes/stackra/web.css` file SHALL differ from 0.33.1's
  only by the coarse-pointer rule.
- **AC-004**: WHILE the pointer is coarse THE buttons, icon buttons and fields of every theme SHALL be at least 44 px
  high.
- **AC-005**: WHEN an app imports `themes/strata/web.css` THE page SHALL draw ADR 0537's values, and `checkTheme` SHALL
  pass every pair in the Strata contrast pairs.
- **AC-006**: WHEN Strata's native stylesheet is rendered THE type sizes, control heights and touch target SHALL equal the
  stackra native stylesheet's.
- **AC-007**: WHILE the line look is active THE `core` button SHALL be the only solid button, danger SHALL be outlined,
  and every button variant SHALL show the focus ring on keyboard focus.
- **AC-008**: WHILE the line look is active THE checked checkbox and the on switch SHALL fill with `core-strong`, the
  switch SHALL be square, and the radio SHALL stay round.
- **AC-009**: WHILE the line look draws a right-to-left page THE selected tab, sidebar item and table row markers SHALL
  sit on the inline start side.
- **AC-010**: WHEN a table column leaves `wrap` out under the line look THE cell SHALL wrap a value longer than its width
  onto more lines, and WHEN `wrap` is `false` THE cell SHALL cut it with an ellipsis.
- **AC-011**: WHEN `EmptyState` renders under the line look with no media THE component SHALL draw the dither tile above
  the title, hidden from assistive technology, and still under reduced motion.
- **AC-012**: WHEN 0.35 is released THE `themes/stackra/web.css` file SHALL equal `themes/strata/web.css`, and
  `themes/stackra-classic/web.css` SHALL equal 0.34's `themes/stackra/web.css`.
- **AC-013**: WHEN 0.36 is released THE package SHALL ship neither the classic theme nor the `strata` alias, and
  `git grep -n "stackra-classic\|themes/strata"` SHALL find no import.
- **AC-014**: WHEN the playground's suites run under Strata in light, dark, English and Arabic, at 200% text, under
  reduced motion and with a coarse pointer THE suites SHALL pass.
- **AC-015**: WHEN Academorix's `theme-bridge.test.mjs` runs against a `@stackra/ui` release of this port THE test SHALL
  report no Stackra token it did not report against 0.33.1.

## Success Criteria _(mandatory)_

- **SC-001**: 0 of the Strata contrast pairs fail, over 5 grounds in 2 modes — verified by: unit
- **SC-002**: in 0.34 the stackra theme's `web.css` differs from 0.33.1's by the coarse-pointer rule alone, and 0 other
  lines — verified by: unit
- **SC-003**: every playground route passes axe under Strata in 4 combinations (light and dark, English and Arabic) —
  verified by: e2e
- **SC-004**: every keyboard stop of the playground's composed screen shows the focus ring under Strata, light and dark
  (the prototype had 71 stops) — verified by: e2e
- **SC-005**: the owner's approval is recorded at Clarified and at Planned, and the spec gate passes at each stage —
  verified by: manual
- **SC-006**: Academorix's bridge test finds 0 new unbridged tokens on each release of the port — verified by: manual

## Out of scope

- Editing figentra/brand. The owner (or the brand session) changes rules §31 and §39 in that repository; this spec
  gives the text.
- Academorix: it keeps its own theme and pins 0.33.1.
- Figentra OS: whether it loads `themes/stackra/web.css` is not known here; it is told of the 0.35 change.
- The theme customizer, the `glass` button variant, and frosted material roles beyond those Strata sets.
- Pixel-level art direction of the dither beyond the sizes in ADR 0537 decision 7.

## Assumptions

- The design kit repository is first-party (the owner's), so its port takes one `ORIGIN.md` line under decision 4 of
  ADR 0291. It has no remote yet, so the commit `5e9015f` is only on the owner's machine; the owner confirms the source is on
  the assigned list.
- The prototype's contrast table predates the true black ground; ADR 0537 decision 3 gives ratios recomputed on
  2026-12-03, and step 4's tests are the authority.
- Ids in mono: the prototype set the row header cell in mono, and `RuleFieldType` has no `id` kind. How an id column is
  marked is the one technical point left to step 2 (plan.md, Open questions).
- Whether HeroUI draws one class for both tab variants is not verified (no installed packages on this workstation);
  step 2 checks it against the installed package first.

## Amendments

Each line is dated and names its source. The requirement text above stays as the owner approved it; these lines say how
the build reads it.

- 2026-12-03 · source: independent review of STA-3193 · (a) The one exception to plan C1's rule "keep HeroUI's
  `data-slot`": the `Stat` label replaces Typography's `typography` slot with `stat-label`. Checked against HeroUI 3.2.6
  styles, the theme renderer and the repo: nothing reads the `typography` slot on that element.
- 2026-12-03 · source: independent review of STA-3193 · (b) FR-003 reads "no visible content (no children)", not "no
  label": a `Badge` with no children, a boolean or an empty string is a dot, labelled or silent; `0` is a number and
  shows, so it is not one.
- 2026-12-03 · source: independent review of STA-3193 · (c) The plan C1 sketch was not followed: no slot types are
  exported, `cellTypeOf` reads `type` structurally (a plain `TableColumn` has none), and `data-type` is written by
  `Table` on the body cells of every column not in `fixedColumns`, not by `DataTable`. `DataTable` keeps its columns as
  they were, so the app's `renderCell(item, column)` receives what it did before. FR-004 therefore holds for a plain
  `Table` too (`text` when the column sets none); the expand and actions columns carry none.
- 2026-12-03 · source: independent review of STA-3193 · (d) Hooks added beyond the plan: `data-kpi-group` on the KPI
  band's card root (the theme selects `.card[data-kpi-group]` for the surface and `[data-slot="kpi-group"] > * + *` for
  the dividers, and the card keeps `data-slot="card"`); the `sidebar-menu-icon` slot on an entry's icon wrapper; and
  `data-variant` on the `Tabs` root, always present (`primary` when none is given; HeroUI draws `primary` with no
  modifier class and `secondary` as `.tabs--secondary`, and it is this wrapper drawing `steps` on `secondary` that makes
  two looks share one class). An `Avatar` keeps a `data-shape` the caller passes.
- 2026-12-03 · source: independent review of STA-3193 · (e) Step 6 rules must scope the cell kinds as
  `.table__cell[data-type=...]`, because HeroUI Typography and React Aria date segments also write `data-type`.
- 2026-12-03 · source: independent review of STA-3193 · (f) The HeroUI facts behind the hooks were checked against 3.2.6
  in the pnpm store; the repo pins 3.2.7. Recheck on the box before step 3 builds on them.
- 2026-12-03 · source: independent review of STA-3193 · (g) Open: the ids-in-mono question (T012) stays with the owner.
  The row-header route is rejected, because row headers here are often names and emails; a contract field is the other
  route and would come back through the spec as an amendment.

- 2026-12-03 · source: STA-3194 build, amended by the independent review of STA-3194 · (h) FR-008 is built as "the
  four action roles lead `.button--core` when the theme's palette defines all four". A theme with none, the stackra
  theme included, writes the rule it wrote on 0.33.1, byte for byte, which is what AC-003, P-004 and SC-002 ask for
  (the stylesheet differs only by the coarse-pointer block; a unit test holds the stylesheet less that block to the
  SHA-256 of 0.33.1's); a rule that always wrote `var(--action, ...)` would have changed the stackra stylesheet beyond
  that block. Both sentences of FR-008 hold: a theme with the roles reads them first, then the core, then the accent,
  and a theme without them draws as on 0.33.1. The roles are all four or none: `defineTheme` refuses a partial set and
  names what is missing, and the renderer, given one directly, writes the 0.33.1 rule, so a button never draws an
  action fill with a label colour from another pair. Scope caveat: `--action` is honoured only when the theme that
  renders the stylesheet defines the roles; app CSS or a scoped preset that sets `--action` over the stackra
  stylesheet is ignored by `.button--core`.
- 2026-12-03 · source: STA-3194 build, amended by the independent review of STA-3194 · (i) The plan C2 file list is
  followed for `theme-layout.type.ts`, `define-theme.function.ts`, `render-web-css.function.ts`,
  `render-line-look-css.function.ts` and the tests, with these differences. `parse-theme-json.function.ts` and
  `derive-theme.function.ts` needed no change: `parseThemeJson` reads a full theme through `defineTheme` and merges a
  changes-only file with `mergeTheme`, and `deriveTheme` spreads the base's layout, so their tests only prove the look
  passes through. `ThemeLook` lives in `src/contracts/types/theme-look.type.ts` (the repository's
  one-declaration-per-file rule, ADR 0305 rules 10 to 13, refuses it beside `ThemeLayout`) and is exported from
  `./contracts`. `themeLookOf` in `src/core/functions/theme-look-of.function.ts` is the one reader of the look, with
  `filled` for a missing or unknown value, so a theme that skipped `defineTheme` can never switch the line rules on;
  it is used inside the package and not exported from the package root, because it has no consumer yet and would be
  public API through 0.36 (a step that needs it outside adds the export then). `renderLineLookCss` is internal, and
  `ACTION_ROLES` (`src/core/constants/action-roles.constant.ts`) names the four roles for `defineTheme` and the
  renderer. The DTCG export and import do not carry `layout.look`, as they carry no other flag of the layout
  (`vibrant`, `cornerShape`).
- 2026-12-03 · source: STA-3194 build, amended by the independent review of STA-3194 · (j) A scoped stylesheet
  (`renderWebCss(theme, { scope })`, the studio's brand presets) writes variables only and no components layer, so
  `layout.look`, the coarse-pointer rule and the action fallback do not reach it; they belong to the app's whole-theme
  stylesheet, and a scoped preset that sets `--action` has no effect on `.button--core` (see (h)). A unit test holds
  that a scoped stylesheet carries neither a line rule nor the coarse block.
- 2026-12-03 · source: independent review of STA-3194 · (k) Open, FR-007 "icon buttons": the coarse-pointer rule sizes
  `.button` and `.button--icon-only`. HeroUI's `.close-button` and the chip close buttons are not `.button--icon-only`
  and stay under 44 px on touch. Small toolbar buttons and buttons inside input groups grow to 44 px, and a group may
  overflow. Both are to be measured in the coarse-pointer browser run (AC-014) before step 4 ships; a change comes back
  here as an amendment.
- 2026-12-03 · source: independent review of STA-3194 · (l) For STA-3199 (0.35): `diffTheme` records only keys present
  in the new theme, so a theme that drops `look` from a line base still reads as line in a changes-only export. A theme
  that switches back writes `"filled"` explicitly.
- 2026-12-03 · source: owner, in the design kit session: approve all recommendations · (m) Closes the open point of (g)
  and of the Assumptions line on ids in mono (T012): the owner approved the narrower automatic rule. The line look sets
  mono automatically only on table cells whose column `type` is `number` or `date`
  (`.table__cell[data-type="number"]`, `.table__cell[data-type="date"]`, scoped as (e) says). Ids are not set in mono
  automatically; no column-level id field is added and no contract changes. The row header route stays rejected. An
  app that wants an id in mono styles that column itself. Where the text still says ids are drawn in mono, the step 6
  builder follows this decision: FR-014 ("mono id, number and date cells") reads "mono number and date cells", which
  also reads into the table rules of tasks T032 and T034; ADR 0537 decision 5 ("mono for id, number and date
  columns") reads the same way, and the amended ADR text is left to the owner's next edit of the record. The
  Assumptions line above is answered and stays as written.
- 2026-12-03 · source: STA-3196 build · (n) The plan C3 lists `STRATA_THEME` and `STRATA_CONTRAST_PAIRS`; the build adds
  a third constant, `STRATA_NATIVE_THEME` (`src/core/constants/strata-native-theme.constant.ts`, exported from the package
  root). FR-011 asks native to take Strata's colours, corners and motion and keep today's native type sizes, control
  heights and touch target; `renderNativeCss(STRATA_THEME)` would write the 13px type and 28 to 40px controls, so
  `themes/strata/native.css` is rendered from the stackra theme with Strata's colour roles, palette, shadows, radii,
  motion, springs, materials and region tokens. Its test holds that `nativeTokens(STRATA_NATIVE_THEME)` and the
  stylesheet read one set of values.
- 2026-12-03 · source: STA-3196 build · (o) `segment` in light is white, as the kit's prototype has it, so a selected
  segment stands off its `default` track; ADR 0537's table gives 0.95 there, which is the track's own grey. Dark is
  0.18, as the table says. The ADR text keeps the table's figure until the owner edits the record.
- 2026-12-03 · source: STA-3196 build · (p) Open, ADR 0537 rule 6 ("no gradients"): the skeleton stays `shimmer`, which
  is a gradient, because the prototype left it as it was and a change moves every loading state. The owner decides.
- 2026-12-03 · source: STA-3196 build · (q) Motion (decision 6) is applied to the steps that are transitions: instant
  120ms, fast 140ms, moderate, base, slow, indicator and slower 160ms, overlays and toasts 160ms in and 120ms out, and
  `reveal` 160ms, all `ease-out`. A loop, hold, delay or stagger (`tick`, `blink`, `floor`, `pulse`, `hold`, `hover-*`,
  `stagger`, `tamo-shimmer`) keeps the stackra theme's value, and so do `count` (900ms) and `emphasis` (600ms), which are
  attention moves rather than transitions. Whether those two also shorten is the owner's call.
- 2026-12-03 · source: STA-3196 build · (r) "Material rim and specular 0" is read as the rim, the specular and the inner
  depth of the glass levels (`ultra-thin`, `glass`, `glass-clear`) set to 0, with the `highlight` share kept and the
  levels left in the theme for a product that opts into glass. The default material mode is `solid`, as in the stackra
  theme.
- 2026-12-03 · source: STA-3196 build · (s) Open, dark backdrop: `oklch(0 0 0 / 0.7)` is the value ADR 0537 proposes so
  a scrim is darker than a true black page's neighbours. It is built as proposed and needs the owner's look at the
  playground before step 8.
- 2026-12-03 · source: STA-3196 build · (t) The theme does not set the 13px base size of the `body` element: it is a
  component rule of the line look (steps 5 and 6). The typography styles carry ADR 0537 decision 4 (body 14/20, small
  13/20, caption 12/16, h1 to h6 24, 20, 16, 14, 13, 13), and `typeScale` keeps Tailwind's scale except `metric`
  (20px, weight 500), so a utility keeps its meaning.
- 2026-12-03 · source: STA-3196 build · (u) The Arabic twins of every Strata style are one pixel and 0.2 of line height
  above their Latin style (ADR 0303 decision 9). The stackra theme's own Arabic twins use other offsets, so the two
  themes' Arabic scales differ by design.
- 2026-12-03 · source: STA-3196 build · (v) `STRATA_CONTRAST_PAIRS` holds every pair ADR 0537 decision 3 lists, over the
  five grounds, in light and dark. Five readings that fall under their level were left out and are not claims of the
  ADR: warning text on `surface-tertiary` is 4.43 (kept as a 3:1 edge mark), accent text on `surface-tertiary` is 4.24,
  `chart-2` on `surface-secondary` and `surface-tertiary` is 2.93 and 2.76, `chart-4` on `surface-tertiary` is 2.92. The
  steel accent and the chart colours are the stackra theme's, so a use of them as text on those grounds is the
  owner's to settle (see the plan's open questions).
- 2026-12-03 · source: STA-3196 build · (w) The accessibility "more contrast" values are the stackra theme's, with the
  focus ring set to Strata's text colour; they were not re-measured over Strata's grounds with a checker, and the
  box's `checkTheme` run is the first measurement.
- 2026-12-03 · source: STA-3196 build · (x) `themes/strata/web.css` and `native.css` are not hand-written: the snapshot
  tests of `strata-theme.constant.test.ts` write them with `vitest run -u` on the box, which is T022. The kit
  (`stackra-artifact-kit`, no remote) is cited at commit `5e9015f` in `ORIGIN.md`; its working tree held nine
  uncommitted lines of component rules and no variable value beyond that commit.
- 2026-12-03 · source: STA-3196 build · (y) The playground pick (`strata.json`) is `STRATA_THEME` written as a
  changes-only layer over the stackra theme and lists the palette steps `buildBrandTheme` would derive otherwise, so the
  builder keeps Strata's own. The `success-hover` and `danger-hover` steps are derived by the builder, as for every
  brand, where the stylesheet derives them in CSS. The pick joins the four contrast and matrix suites of the
  playground's brand themes; their rows were checked by arithmetic, not run.

## Status history

- 2026-12-03 · — → Draft · claude (STA-3192) · created from the owner's decisions of 2026-12-03; waits for the owner's
  Clarified approval
- 2026-12-03 · Draft → Clarified · owner · approved in the design kit session after the STA-3192 report ("approved,
  start STA-3193")
- 2026-12-03 · Clarified → Planned · owner · the same approval covers the plan, since it asks for step 2 to start; ADR
  0537 stays proposed until the brand rules carry the matching text (T005)
