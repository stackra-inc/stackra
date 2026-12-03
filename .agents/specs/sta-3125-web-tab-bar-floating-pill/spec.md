# Feature Specification: the web TabBar as a floating pill on mobile web

**Feature Branch**: `figentra/sta-3125-tabbar-a-floating-glass-pill-on-mobile-web`

**Created**: 2026-12-03

**Status**: Implementing <!-- Draft → Clarified → Planned → Tasked → Implementing → Done, or Abandoned / Superseded (OR12). spec-gate refuses a status ahead of its artifacts; append every change to Status history -->

**Tier**: feature

**Approver**: owner <!-- a new variant and a changed default look are product decisions (ADR 0502 decision 4) -->

**Linear**: STA-3125

**Linear project**: none

**Clarifications status**: complete

**Analyze**: —

**Input**: STA-3125. On 2026-12-03, looking at the iPhone board of the artifact kit's canvas, the owner wrote: "for
the mobile app navigation bar, it should be liquid glass and it should be pilled". That was about the phone app's
bar, which the kit now draws as the iOS 26 system bar. The lead session then asked whether the library's web `TabBar`
should become a floating pill too, and recommended yes. The owner answered "do all" to a list that included it, so
the owner accepted that recommendation on 2026-12-03 (STA-3125). The Planned approval of this spec is where the owner
confirms the design. Today a native Stackra app draws the system tab bar on a phone (the Liquid Glass pill on iOS 26),
while mobile web draws a full-width bar with a top rule, so the two look different.

## Impact _(mandatory, answer every line before /flow-clarify completes)_

- **Apps touched**: apps/playground (two new demos and a new e2e test of the tab bar route); apps/docs is touched only
  by the ADR 0317 amendment, applied with the code after the approval
- **Services touched**: none
- **Packages touched**: packages/design-system/ui (the web `TabBar`, the new `TabBarVariant` enum, the comments of
  `TabBarContractProps`, the native `TabBar` header and the README); packages/design-system/showcase (the registry
  entry, its en and ar text and the generated API)
- **Public contract change**: additive: a new `TabBarVariant` enum under `src/contracts/enums/` and a web-only
  `variant` prop. The default look of the web `TabBar` changes from a full-width bar to a floating pill; no type,
  prop or export is removed.
- **Cross-service events**: none
- **Tenancy and data**: none
- **Security and privacy**: none
- **Secrets**: none
- **ADR needed**: no new ADR. ADR 0317 decision 7 is amended in place; the proposed text is in plan.md (ADRs)
- **New dependencies**: none
- **Deploy modes**: same in all three
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: the web `TabBar` below `md`; the native `TabBar` and the system tab bars are unchanged
- **Docs to update**: apps/docs/src/docs/adr/0317-stackra-ui-wave-6-shell-and-routing-props-vocabulary.mdx (the
  amendment), packages/design-system/ui/README.md, the showcase registry text, `.changeset/ui-tab-bar-floating-pill.md`
- **Lane**: full (a UI surface and a file under `src/contracts/`)
- **Change risk**: R2 (a shared UI library every app renders; a public contract file; no data, auth or money path)

## Discovery _(mandatory, before the requirements)_

- **Current behaviour**: the web `TabBar` is a `nav` with the classes `material-role-tab-bar`, `border-t`,
  `border-separator` and `pb-[env(safe-area-inset-bottom)]`, and when `position` is `fixed` it adds `fixed`,
  `inset-x-0`, `bottom-0`, `z-(--z-float)` and `md:hidden`. Each tab is a React Aria `Link`, `min-h-14`, with a 20 px
  icon and a 12 px label; the current one is `font-medium text-accent-soft-foreground`, the others `text-muted hover:text-foreground` (SRC-001). In the Stackra
  theme the `tab-bar` role is glass, but the theme's `solid` mode makes it opaque (SRC-004). Nothing pads the page
  for a fixed bar (SRC-008). The web form was built under STA-1371, yet four records still say it has none (SRC-002).
- **Topology**: `packages/design-system/ui/src/react/tab-bar/`, `src/contracts/enums/`,
  `src/contracts/types/tab-bar-contract-props.type.ts`, `src/native/tab-bar/tab-bar.tsx` (comment only),
  `packages/design-system/showcase/`, `apps/playground/src/demos/free/tab-bar/`, `apps/playground/e2e/__tests__/`
  (SRC-001, SRC-002, SRC-013).
- **Dependencies**: none. The playground is still the component review surface; the generated docs pages have not
  landed (SRC-013).
- **Ownership**: the design-system package; the look is the owner's decision (SRC-010, SRC-014).
- **Constraints already decided**: ADR 0302 decision 3, ADR 0317 decisions 4, 6 and 7, ADR 0320 decisions 4, 8 and
  11, ADR 0501 section 9, ADR 0060 decisions 3 and 4, ADR 0061 decision 2, ADR 0502 decisions 2 and 4 (SRC-003,
  SRC-004, SRC-009, SRC-012, SRC-014).

### Sources

- **SRC-001** (FR-001 to FR-008, NFR-001): `packages/design-system/ui/src/react/tab-bar/tab-bar.tsx` at ebc2e42fc:
  lines 9 (each tab at least 56 px high), 34-35 (root and fixed classes), 53-57 (tab classes), 63 (20 px icon),
  71 (badge); `tab-bar.props.ts:12-13` (`position`)
- **SRC-002** (FR-009): the web form came from STA-1371 ("wave A, owner request 2026-10-29":
  `packages/design-system/showcase/src/registry/components/free/tab-bar.ts:6`,
  `apps/playground/src/demos/free/tab-bar/main.tsx:7`); still saying "no web form": ADR 0317 line 69,
  `ui/src/contracts/types/tab-bar-contract-props.type.ts:5-8` (also "Runtime: react-native"),
  `ui/src/native/tab-bar/tab-bar.tsx:11-12`, `ui/README.md:430-431`
- **SRC-003** (FR-005): ADR 0320 decision 4 (muted text holds 4.5:1 on `thick` only, lines 54-63), decision 8 (the
  Stackra theme stays `studio` and `solid`, lines 157-162), decision 11 (blur only in the material layer, lines
  176-180)
- **SRC-004** (FR-005, NFR-003): ADR 0501 section 9, the role table (`tab-bar` glass in front and studio, line 273);
  `tokens/src/core/constants/material-family-roles.constant.ts:19,39`;
  `tokens/src/core/constants/stackra-theme.constant.ts:597-598` (`studio`, `solid`);
  `tokens/assets/public/themes/stackra/web.css`: 724-734 (solid mode), 1489-1494 (the role class and its 1 px
  edge), 1594 (`[data-pressed]` scales a material surface), 448 and 629 (`--floating-shadow`), 239
  (`--radius-pill`), 230 (`--z-float`), 358 (`--safe-area-bottom`), 125 (`--text-3xs`, 10 px)
- **SRC-005** (FR-003, FR-005, FR-006, NFR-002): `web.css` colour roles 418-419 and 599-600 (`accent-soft` and its
  foreground), fallbacks 1874-1887, 1948-1953 and 1970-1972 (reduced transparency and more contrast), 1996-2019
  (forced colours border every material role), 2123-2128 (`--focus` is Highlight in forced colours)
- **SRC-006** (FR-003, FR-006): `ui/src/react/sidebar/sidebar-menu-item.tsx:44-46` (hover and pressed `bg-default`,
  current `bg-accent-soft text-accent-soft-foreground`)
- **SRC-007** (FR-003, NFR-002): `tokens/src/core/constants/__tests__/stackra-theme.constant.test.ts:455`
  (foreground holds 4.5:1 on the glass level); `tokens/src/core/functions/render-material-css.function.ts:64-70`
  (`tab-bar` is not a muted role); contrast computed from SRC-005 values through 8-bit sRGB: `accent-soft-foreground`
  on `accent-soft` 7.71:1 light and 9.84:1 dark, `accent-soft` on `surface` 1.19:1 and 1.30:1, `focus` on `surface`
  4.92:1 and 8.84:1
- **SRC-008** (FR-007): `ui/src/react/app-shell/app-shell.tsx:5-7,118,122,128-150` (a drawer below `md`, no bottom
  padding, an embedded shell scrolls inside its own box); `ui/src/react/screen/screen.tsx:32`;
  `ui/src/react/toast/toast-provider.tsx:34,49`; `ui/src/react/fab/fab.tsx:30`
- **SRC-009** (FR-008): ADR 0060 decisions 3 and 4; ADR 0317 decisions 4, 6 and 7 (lines 57-73)
- **SRC-010** (FR-001, FR-009): STA-3125: the owner's words of 2026-12-03 and the accepted recommendation, as the
  Input says
- **SRC-011** (FR-002, FR-004): STA-3125: the iOS 26 tab bar measured on the iOS 26.5 simulator, iPhone 17 Pro, 402 by
  874 pt, within 1 pt: a capsule 62 pt high, its bottom 20 pt above the screen edge, side margin 21 pt, natural width
  104 + (n - 1) x 87.5 pt; a selected lozenge 54 pt high inside a 4 pt padding; icon 24 pt, label 10 pt medium
- **SRC-012** (FR-010): `ui/src/native/tab-bar/tab-bar.tsx`; `apps/mobile/src/navigation/tab-navigator.tsx:11,64`
  (the system tabs); ADR 0061 decision 2
- **SRC-013** (FR-009): `apps/playground/e2e/__tests__/playground.e2e.test.ts:26-28,107` (axe over every route; no
  tab bar e2e exists); `apps/docs/src/docs/design-system.mdx:62-68` (generated component pages are still to come)
- **SRC-014** (FR-001, FR-009): ADR 0502 decision 2 (a `src/contracts/` change is at least feature) and decision 4
  (the owner approves product decisions)
- **SRC-015** (FR-001): the `variant` vocabulary: `ui/src/contracts/enums/sidebar-variant.enum.ts:12` (`floating`),
  `ui/src/contracts/types/task-tray-contract-props.type.ts:32` (`docked`)

## Glossary _(full lane)_

- **Pill**: the floating capsule of the `floating` variant, fully rounded with `--radius-pill`.
- **Lozenge**: the rounded fill behind the current tab, inside the pill.
- **Docked**: today's full-width bar with a top rule, kept as `variant="docked"`.
- **Clearance**: the height a fixed pill takes from the bottom of the page: the pill, its bottom offset and an 8 px gap.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Mobile web looks like the phone app (Priority: P1)

A person opens a Stackra web app on a phone. The main places sit in a floating pill above the home indicator, as in
the iPhone app, and the current place is on a soft lozenge.

**Why this priority**: the owner asked for the phone's bar to be a pill, and accepted the same look for mobile web.

**Independent Test**: `react/tab-bar/__tests__/tab-bar.test.tsx` and
`apps/playground/e2e/__tests__/tab-bar.e2e.test.ts`.

**Acceptance Scenarios**:

1. **Given** three tabs at 402 px, **When** the page renders, **Then** a centred pill 272 px wide and 62 px high sits
   20 px above the bottom edge.
2. **Given** five tabs at 320 px, **When** the page renders, **Then** the pill spans 280 px with 20 px side margins and
   each tab is 54 px wide and 62 px high.

### User Story 2 - An app keeps the edge-to-edge bar (Priority: P2)

A developer who wants the earlier bar passes `variant="docked"` and gets today's full-width bar.

**Why this priority**: the default look changes, so the earlier look stays one prop away.

**Independent Test**: `tab-bar.test.tsx` (the `docked` classes) and the `docked` demo.

**Acceptance Scenarios**:

1. **Given** `variant="docked"`, **When** the bar renders, **Then** it is full width with its top rule.

### User Story 3 - The page ends above the bar (Priority: P2)

A person scrolls to the end of a long page. The last item ends above the pill, not under it.

**Why this priority**: a floating bar hides the end of the page unless something clears it.

**Independent Test**: `tab-bar.test.tsx` (the spacer) and the e2e scroll check.

**Acceptance Scenarios**:

1. **Given** a fixed pill and a page that scrolls the document, **When** it is scrolled to its end, **Then** the last
   line sits above the pill's top edge.

### Edge Cases

- **EC-01**: a label wider than its tab: it ends in an ellipsis, and the full label stays in the tab's name.
- **EC-02**: 200% text: every size is in rem and the pill uses `min-h`, so it grows; at 320 px with five tabs the labels
  truncate early.
- **EC-03**: a page that scrolls inside its own container (`AppShell isEmbedded`): the spacer does not help; the page
  pads itself, and the README says so.
- **EC-04**: a focused link mid-page can scroll under the fixed pill (WCAG 2.2 SC 2.4.11); the app's scroller needs
  `scroll-padding-block-end`. The README says so, and a follow-up issue covers it.
- **EC-05**: without `viewport-fit=cover` in the app's viewport meta, `env(safe-area-inset-bottom)` is 0 and the pill
  sits 20 px above the bottom edge.
- **EC-06**: an app with `collapseBelow="lg"` shows neither the bar nor the sidebar column between `md` and `lg`.
- **EC-07**: a bottom toast or a `Fab` overlaps the pill; a follow-up issue covers it.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: THE web `TabBar` SHALL take `variant` of `TabBarVariant` (`floating` or `docked`), default `floating`,
  and WHEN `variant` is `docked` THE bar SHALL keep the classes it has today. Sources: SRC-001, SRC-010, SRC-014,
  SRC-015
- **FR-002**: WHILE `variant` is `floating` THE web `TabBar` SHALL draw a pill with `--radius-pill`, tabs 62 px high,
  4 px inline padding, tabs 88 px wide that shrink evenly once the pill meets 20 px side margins, and WHEN `position`
  is `fixed` it SHALL sit centred, hidden from `md` up, with its bottom edge at the larger of 20 px and the bottom
  safe-area inset less 14 px. Sources: SRC-001, SRC-004, SRC-011
- **FR-003**: WHILE `variant` is `floating` THE current tab SHALL sit on a lozenge 54 px high, inset 4 px from the
  pill's top and bottom, filled with `accent-soft`, with its icon and label in `accent-soft-foreground` and its label
  semibold; THE other tabs SHALL be `foreground` with a medium label. Sources: SRC-001, SRC-005, SRC-006, SRC-007
- **FR-004**: WHILE `variant` is `floating` THE tab icon SHALL be 24 px and THE label SHALL be `--text-3xs` (10 px)
  under it. Sources: SRC-001, SRC-004, SRC-011
- **FR-005**: THE web `TabBar` SHALL ask for the `tab-bar` material role only, author no blur, and keep the role class
  and `data-pressed` off its tabs; WHILE `variant` is `floating` THE bar SHALL draw no `border-t`. Sources: SRC-003,
  SRC-004, SRC-005
- **FR-006**: WHILE `variant` is `floating` THE focus ring SHALL follow the lozenge's shape, a tab that is not current
  SHALL show a `bg-default` lozenge while hovered or pressed, colour changes SHALL use `--duration-fast` and stop
  under reduced motion, and in forced colours THE current lozenge SHALL draw a border. Sources: SRC-005, SRC-006
- **FR-007**: WHEN `position` is `fixed` THE web `TabBar` SHALL also render an `aria-hidden` block, hidden from `md`
  up, as high as its clearance. Sources: SRC-008
- **FR-008**: THE row SHALL follow the reading direction, THE badge SHALL sit at the icon's inline end inside the
  lozenge, and THE tab's name SHALL keep its label and badge ("Orders, 3"). Sources: SRC-001, SRC-009
- **FR-009**: THE contract comment of `TabBarContractProps`, the native `TabBar` header, the `@stackra/ui` README and
  ADR 0317 SHALL say that `TabBar` has a web form and that it floats as a pill by default. Sources: SRC-002, SRC-010,
  SRC-013, SRC-014
- **FR-010**: THE native `TabBar` SHALL take no `variant` and SHALL render as it does today. Sources: SRC-012

### Non-functional Requirements

- **NFR-001**: THE web `TabBar` SHALL keep every tab at least 56 px high and at least 24 px wide at a 320 px viewport
  with five tabs. Sources: SRC-001
- **NFR-002**: THE current tab's label SHALL hold at least 4.5:1 against its lozenge in light and dark, and the other
  labels SHALL use `foreground`, which holds 4.5:1 on the glass level. Sources: SRC-005, SRC-007
- **NFR-003**: THE change SHALL add no token, no CSS file and no dependency. Sources: SRC-004

## Acceptance criteria _(mandatory for a tiered spec, ADR 0502)_

- **AC-001**: WHEN the web `TabBar` renders with no `variant` THE root SHALL carry `data-variant="floating"` and no
  `border-t`.
- **AC-002**: WHEN the web `TabBar` renders with `variant="docked"` THE root SHALL carry the classes of commit
  ebc2e42fc (`border-t border-separator`, and with `position="fixed"` `fixed inset-x-0 bottom-0`).
- **AC-003**: WHEN three tabs render at a 402 px viewport THE pill SHALL be 272 px wide and 62 px high, centred, with
  its bottom edge 20 px above the viewport's.
- **AC-004**: WHEN five tabs render at 320, 360 and 402 px THE pill SHALL keep at least 20 px from each side edge, and
  each tab SHALL be at least 56 px high and 24 px wide.
- **AC-005**: WHEN a tab is current THE lozenge SHALL be 54 px high, `accent-soft`, and its label
  `accent-soft-foreground` and semibold, and no tab SHALL carry `text-muted`.
- **AC-006**: WHEN `position` is `fixed` THE `TabBar` SHALL render one `aria-hidden` block outside the accessibility
  tree, and WHEN `position` is `static` it SHALL render none.
- **AC-007**: WHEN the page is right to left THE first tab SHALL sit at the right of the pill.
- **AC-008**: WHEN the tab bar route is checked in the solid, frosted, glass and liquid modes, light and dark, English
  and Arabic, THE axe check SHALL find no violation.
- **AC-009**: WHILE forced colours are active THE pill SHALL draw a border and THE current lozenge SHALL draw a border.
- **AC-010**: THE contract comment, the native header, the README and ADR 0317 SHALL say that the web form exists and
  floats as a pill by default, and no file SHALL say that `TabBar` has no web form.

## Success Criteria _(mandatory)_

- **SC-001**: the unit tests of the web `TabBar` prove AC-001, AC-002, AC-005 and AC-006, verified by: unit
- **SC-002**: the tab bar e2e test proves AC-003, AC-004, AC-007, AC-008 and AC-009 at 3 of 3 widths, verified by: e2e
- **SC-003**: `git grep -n "no web form"` finds no line about `TabBar` in `packages/design-system` or in ADR 0317
  outside its amended decision, verified by: manual
- **SC-004**: in Safari on the iOS 26.5 simulator, as a page and as a home-screen app, the pill clears the home
  indicator in 2 of 2 cases, verified by: manual

## Out of scope

- The native adapted `TabBar` (`src/native/tab-bar/tab-bar.tsx`) and the system tab bars (iOS Liquid Glass and the
  Material 3 bar).
- A separate search button, minimise on scroll (`minimizeOnScroll` of ADR 0295), a lozenge that slides between tabs and
  a scroll edge fade.
- An `AppShell` slot for the tab bar; lifting a bottom toast or a `Fab` clear of the pill (EC-07); the focus clearance
  of EC-04. These become follow-up issues (plan.md, Delegation and risk plan).

## Assumptions

- **Choice A: the Stackra theme keeps its solid material** (recommended; confirmed by the owner on 2026-12-03 at
  the Planned approval). In the Stackra theme the pill is opaque, with its 1 px edge and the floating shadow. It
  turns to glass when a theme or an app chooses a glass material, as ADR 0320 decision 8 says. Glass on this role
  alone inside a solid page cannot be expressed today without a new token.
- **Choice B: the label is 10 px** (recommended; confirmed by the owner on 2026-12-03 at the Planned approval),
  `--text-3xs`, as the iPhone draws it. Today's label is 12 px (`text-xs`).
- **Choice C: `floating` on every platform, `docked` by choice** (recommended; confirmed by the owner on 2026-12-03
  at the Planned approval). Android mobile web gets the pill too; an app that wants the Material look passes
  `variant="docked"`.
- No app in this repository renders the web `TabBar` outside its two playground demos, so the changed default reaches
  only consumers of the published package, through a minor changeset (SRC-002).
- The iOS measurements of SRC-011 stand for the look the owner wants; the web numbers differ from them by 8 px or less.

## Open questions

None.

## Amendments

None.

## Status history

- 2026-12-03 · — → Draft · Claude (STA-3125 session) · created from the design report of 2026-12-03 and STA-3125
- 2026-12-03 · Draft → Clarified · Claude (STA-3125 session) · clarifications complete; the lead's corrections of
  2026-12-03 applied; choices A to C recorded under Assumptions for the owner to confirm
- 2026-12-03 · Clarified → Planned · Claude (STA-3125 session) · plan.md; Approved by owner 2026-12-03 (the owner in
  chat: "approved both specs", after a summary of the spec and of choices A to C, confirmed as recommended)
- 2026-12-03 · Planned → Tasked · Claude (STA-3125 session) · tasks.md from plan.md, for the builder; the Planned
  approval is recorded on the Planned line above
- 2026-12-03 · Tasked → Implementing · Claude (STA-3125 builder) · T001 built; the component, demos, tests, records
  and changeset follow; their unit and e2e tests, T011's generator and `pnpm verify` run later on the box (label
  `needs-testing`)
