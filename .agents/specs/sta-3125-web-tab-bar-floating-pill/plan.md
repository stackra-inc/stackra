# Implementation Plan: the web TabBar as a floating pill on mobile web

**Spec**: `.agents/specs/sta-3125-web-tab-bar-floating-pill/spec.md` · **Linear**: STA-3125 · **Date**: 2026-12-03

**Input**: Feature specification from `.agents/specs/sta-3125-web-tab-bar-floating-pill/spec.md`

## Summary

The web `TabBar` gains `variant`, `floating` by default and `docked` for today's bar. `floating` is a centred pill on
the `tab-bar` material role that hugs its tabs, floats 20 px above the bottom edge (or the safe-area inset less 14 px),
and puts the current tab on an `accent-soft` lozenge. A fixed pill also renders a hidden block of its own height, so a
page that scrolls the document ends above it. The material, the tokens and the native `TabBar` do not change. The
records that say `TabBar` has no web form are corrected, and ADR 0317 is amended with the text under ADRs below, both
after the owner's Planned approval. Nothing is built in this round.

## Technical Context

- **Language**: TypeScript (ESM), React 19, Tailwind v4, React Aria Components
- **Members**: `packages/design-system/ui` (`tier:lib`), `packages/design-system/showcase` (`tier:lib`, private),
  `apps/playground` (`tier:app`), `apps/docs` (`tier:app`, the ADR only)
- **Testing**: vitest with jsdom in `src/**/__tests__/` (ADR 0022); Playwright and axe in `apps/playground/e2e/`
- **Storage**: none
- **Runtime target**: a library (browser); react-native is unchanged

## Key trade-off and research

- **Trade-off: the pill is the new default**, not a variant beside the bar. The owner accepted that mobile web should
  match the iPhone app, and nothing in this repository renders the web `TabBar` except its two demos. The cost is a
  changed look for every consumer of the published package, so the changeset is minor and names `docked`.
- **Trade-off: the bar clears its own space** with a hidden block, not an `AppShell` slot. ADR 0317 decision 4 keeps
  shell pieces from importing each other. The cost is that a page scrolling inside its own container pads itself.
- **Research**: `react/tab-bar/tab-bar.tsx` and its test; the native `TabBar` and `apps/mobile` tab navigator; the
  material layer in `tokens/assets/public/themes/stackra/web.css` and `render-material-css.function.ts`; the Sidebar's
  current item; `AppShell`, `Screen`, `ToastProvider` and `Fab`; ADRs 0060, 0061, 0302, 0317, 0320, 0501 and 0502;
  the iOS 26.5 simulator measurements of STA-3125 (spec SRC-001 to SRC-015).

## Applicable standards

| Rule                                                                                                    | How it is enforced                                                          |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Sizes from the theme scale, no literal px or rem (ADR 0501)                                             | check: `stackra/no-literal-length`                                          |
| Radius from the radius roles (ADR 0501)                                                                 | check: `stackra/no-literal-radius`                                          |
| Durations from the motion tokens (ADR 0501)                                                             | check: `stackra/no-literal-duration`                                        |
| z-index from the z tokens (ADR 0501)                                                                    | check: `stackra/no-literal-z-index`                                         |
| Blur only in the material layer (ADR 0320 decision 11)                                                  | check: `stackra/no-backdrop-filter`                                         |
| Logical CSS, light and dark (ADR 0060)                                                                  | check: the playground axe sweep in both schemes and both directions; review |
| Targets at least 24 by 24 CSS px (WCAG 2.2 SC 2.5.8) and tabs at least 56 px high (the TabBar contract) | check: the tab bar e2e test                                                 |
| Tests beside their subjects in `__tests__/` (ADR 0022)                                                  | check: `pnpm validate`                                                      |
| One declaration per file (ADR 0305)                                                                     | check: `pnpm validate`; review                                              |
| The showcase API is generated from the props files                                                      | check: `gen:check` of `@stackra/showcase`                                   |
| An Accepted ADR changes by a dated amendment                                                            | review: architecture-guardian                                               |

## Constitution Check

| Law                                   | Result | Note                                                                    |
| ------------------------------------- | ------ | ----------------------------------------------------------------------- |
| Boundaries (tier direction, ADR 0003) | PASS   | `react` imports `contracts`; no new member or import direction          |
| Secrets (ADR 0009)                    | N/A    | no secret is read or written                                            |
| Security                              | N/A    | layout and styling only                                                 |
| HTTP and events                       | N/A    | no endpoint or event                                                    |
| Tenancy                               | N/A    | no data                                                                 |
| Delegation                            | PASS   | one session, one branch                                                 |
| Not built yet (ADR 0011)              | PASS   | nothing added                                                           |
| Test placement (ADR 0022)             | PASS   | unit tests beside the component; e2e in the playground                  |
| Versions and catalogs                 | PASS   | no dependency added                                                     |
| Deploy modes (ADR 0076)               | PASS   | same everywhere                                                         |
| Licence tier (ADR 0077)               | PASS   | free                                                                    |
| Docs and ADRs                         | PASS   | ADR 0317 amendment after the approval; README, registry text, changeset |

## Deploy modes

| Mode       | Behaviour |
| ---------- | --------- |
| SaaS       | same      |
| On-prem    | same      |
| Air-gapped | same      |

## Correctness properties

- **P-001**: for every web `TabBar` with no `variant` the root is `floating`, and for every one with `variant="docked"` the root carries today's classes. Validates: FR-001
- **P-002**: for every tab count from 1 to 5 and every viewport from 320 to 767 px, the pill's width is the smaller of 8 + 88n px and the viewport less 40 px, it is 62 px high and centred. Validates: FR-002
- **P-003**: for every rendered floating bar, exactly the current tab has an `accent-soft` lozenge and no tab carries `text-muted`. Validates: FR-003
- **P-004**: for every floating tab the icon box is 24 px and the label is `--text-3xs`. Validates: FR-004
- **P-005**: for every floating bar the root carries `material-role-tab-bar` and no `border-t`, and no tab carries the role class. Validates: FR-005
- **P-006**: for every floating tab the focus ring and the hover and pressed fills sit on the lozenge, and the current lozenge has a border in forced colours. Validates: FR-006
- **P-007**: for every bar, a hidden block is rendered if and only if `position` is `fixed`. Validates: FR-007
- **P-008**: for every direction the first item sits at the inline start, and every tab's name is its label, then its badge when it has one. Validates: FR-008
- **P-009**: no file in `packages/design-system` and no undecided line of ADR 0317 says that `TabBar` has no web form. Validates: FR-009
- **P-010**: the native `TabBar`'s props and output are those of commit ebc2e42fc. Validates: FR-010

## Architecture overview

The web `TabBar` reads `TabBarVariant` from `src/contracts/enums/` and its shared props from `TabBarContractProps`.
It asks the material layer for the `tab-bar` role by class and authors no blur. Theme tokens give every size, colour,
radius, shadow and duration. Apps place it themselves; `AppShell` does not import it.

```mermaid
flowchart TD
  app["an app's page"] --> tabbar["web TabBar"]
  tabbar --> contract["TabBarContractProps"]
  tabbar --> variant["TabBarVariant"]
  tabbar --> link["React Aria Link"]
  tabbar --> role["material-role-tab-bar class"]
  role --> tokens["@stackra/tokens web.css"]
```

## Components and responsibilities

Four components: the variant enum, the web component, the corrected comments and the showcase with its tests.

### C1 TabBarVariant

**Responsibility**: the two looks of the web `TabBar` · **Location**: `packages/design-system/ui/src/contracts/enums/`

```text
packages/design-system/ui/src/contracts/
├── enums/tab-bar-variant.enum.ts     (new)
└── index.ts                          (export it)
```

```ts
/** The looks of the web TabBar. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the looks carry no labels.
export const TabBarVariant = Object.freeze(["floating", "docked"] as const);

/** One TabBar look. */
export type TabBarVariant = (typeof TabBarVariant)[number];
```

**Behaviour**: values only, as `SidebarVariant` is.

**Failure modes**: none; a value outside the tuple is a type error.

### C2 Web TabBar

**Responsibility**: the floating pill and the docked bar · **Location**: `packages/design-system/ui/src/react/tab-bar/`

```text
packages/design-system/ui/src/react/tab-bar/
├── tab-bar.props.ts                  (variant added)
├── tab-bar.tsx                       (the floating look, the spacer)
└── __tests__/tab-bar.test.tsx        (new cases)
```

```ts
/** Props of the web TabBar. */
export type TabBarProps = TabBarContractProps & {
  /** `fixed` (the default) pins it to the bottom of the viewport on small screens; `static` keeps it in the flow. */
  readonly position?: "fixed" | "static" | undefined;
  /**
   * `floating` (the default) is a pill clear of the screen edges, the current tab on a lozenge; `docked` is the
   * full-width bar with a top rule. Web only: the native TabBar takes no variant.
   */
  readonly variant?: TabBarVariant | undefined;
  /** Styles the bar. */
  readonly className?: string | undefined;
};

/** The pill's bottom edge: 20 px, or the bottom safe-area inset less 14 px when that is larger. */
const FLOAT_BOTTOM =
  "bottom-[max(calc(var(--spacing)*5),calc(var(--safe-area-bottom)-var(--spacing)*3.5))]";

/** A bottom bar of up to five tabs. */
export declare function TabBar(props: TabBarProps): ReactElement;
```

**Behaviour**:

- `docked`: exactly today's classes (`tab-bar.tsx:34-35` at ebc2e42fc) and today's tab classes, except that labels
  that are not current turn from `text-muted` to `text-foreground` (NFR-002).
- `floating`, root: `material-role-tab-bar rounded-[var(--radius-pill)]`, `data-variant="floating"` and
  `data-position`. Fixed: `fixed inset-x-5 mx-auto w-fit z-(--z-float) md:hidden` plus `FLOAT_BOTTOM`. Static:
  `mx-auto w-fit max-w-full`. No `border-t` and no safe-area padding inside the pill.
- `floating`, row: the `ul` is `flex px-1`; each `li` is `w-22 min-w-0 shrink` (88 px), so the pill is 8 + 88n px and
  its tabs shrink evenly once it meets the margins. At 320, 360 and 402 px, two and three tabs hug (184 and 272 px);
  four tabs hug at 402 px (360 px) and span at 320 and 360 px (68 and 78 px a tab); five tabs span everywhere (54, 62
  and 71 px a tab).
- `floating`, tab: the `Link` is `group relative min-h-15.5` (62 px) and fills its cell, so the target is 62 px high.
  Inside it an `aria-hidden` lozenge span is `absolute inset-x-0 inset-y-1 rounded-[var(--radius-pill)]` (54 px
  high). Current: lozenge `bg-accent-soft`, content `text-accent-soft-foreground`, label `font-semibold`, lozenge
  `forced-colors:border`. Not current: content `text-foreground`, label `font-medium`, lozenge `bg-default` on
  `group-data-[hovered]` and `group-data-[pressed]`. The lozenge's colour changes over `duration-(--duration-fast)`
  with `motion-reduce:transition-none`.
- `floating`, focus: the `Link` drops its own outline; the lozenge draws it on `group-data-[focus-visible]` with
  `--focus-ring-width`, `--focus-ring-style` and `outline-focus`.
- `floating`, content: icon box `size-6` with `[&_svg]:size-6`; label `text-(length:--text-3xs)` with `truncate`, gap
  `gap-0.5`. The badge keeps `-end-2 -top-1` on the icon box; neither the pill nor the lozenge clips.
- Fixed, either variant: after the `nav`, an `aria-hidden` block `md:hidden` as high as the clearance: the 62 px pill,
  the bottom offset and an 8 px gap for `floating`, the bar's own height and the inset for `docked`.
- Never put `material-role-tab-bar` or `data-pressed` on a tab: the material's `[data-pressed]` rule scales the whole
  surface (`web.css:1594`).

**Failure modes**: no `backdrop-filter` or `color-mix()` → the material's own fallbacks make the pill solid; no
`viewport-fit=cover` → the inset is 0 and the pill sits 20 px up (spec EC-05).

### C3 Corrected records

**Responsibility**: every file says what the code does · **Location**: `packages/design-system/ui/`

```text
packages/design-system/ui/
├── src/contracts/types/tab-bar-contract-props.type.ts   (comment)
├── src/native/tab-bar/tab-bar.tsx                       (header comment)
└── README.md                                            (lines 430-431)
```

```ts
/**
 * Stackra file contract:
 * Purpose: the props every runtime's `TabBar` takes: the places it lists and the spoken name of the bar. A tab shows
 *          the item's icon, label and badge; the bar shows the first five items, the most a phone's tab bar holds.
 * Boundary: types only. The web form lists the same items below `md`, where the Sidebar's column is gone, and adds
 *           the web-only `position` and `variant` (ADR 0317 as amended on the approval date, STA-3125). The bar
 *           never reads the router, so the selected tab is the item's `isCurrent`, and `children` are left out.
 * Runtime: isomorphic
 */
export interface TabBarContractProps extends LandmarkContractProps {
  /** The tabs, in order from the inline start; only the first five are drawn. */
  readonly items: readonly NavigationItem[];
}
```

**Behaviour**: comments only; the type does not change. The native header drops "It has no web form" and says the
web form is a separate implementation (ADR 0302 decision 3).

**Failure modes**: none.

### C4 Showcase, demos and tests

**Responsibility**: the review surface and the proof · **Location**: `packages/design-system/showcase`,
`apps/playground`

```text
packages/design-system/showcase/
├── src/registry/components/free/tab-bar.ts      (examples, tokens)
├── assets/lang/en/showcase.json                 (description, tags, demo titles)
├── assets/lang/ar/showcase.json                 (the same in Arabic)
└── api/react/free/tab-bar.json                  (regenerated by gen)
apps/playground/
├── src/demos/free/tab-bar/three.tsx             (new: three tabs, floating)
├── src/demos/free/tab-bar/docked.tsx            (new: variant docked)
├── src/demos/free/tab-bar/tab-bar-keys.constant.ts   (new keys)
└── e2e/__tests__/tab-bar.e2e.test.ts            (new)
```

```ts
/** The Tab bar entry of the component registry. */
export const FREE_TAB_BAR: ComponentEntry = {
  slug: "tab-bar",
  tier: "free",
  category: "navigation",
  platforms: ["react", "native"],
  packageName: "@stackra/ui",
  exportName: "TabBar",
  parts: ["TabBar"],
  hero: {},
  examples: [
    { id: "main", card: true },
    { id: "three", platforms: ["react"] },
    { id: "docked", platforms: ["react"] },
    { id: "arabic", platforms: ["react"] },
  ],
  related: ["free/sidebar", "free/tabs", "free/navigation-list"],
  tokens: [
    "color.accent-soft",
    "color.accent-soft-foreground",
    "color.danger",
    "color.separator",
    "radius.full",
  ],
  keywords: ["tab bar", "bottom navigation", "bottom tabs", "mobile nav", "badges", "pill"],
  status: "new",
};
```

**Behaviour**: the demos render `position="static"`, so the pill sits in its card. The e2e test measures them at 320,
360 and 402 px wide, and one page at 402 by 874 px renders a fixed pill.

**Failure modes**: `gen:check` fails until `api/react/free/tab-bar.json` is regenerated.

## Files and folders

```text
packages/design-system/ui/
├── src/contracts/enums/tab-bar-variant.enum.ts          (new)
├── src/contracts/index.ts                               (export)
├── src/contracts/types/tab-bar-contract-props.type.ts   (comment)
├── src/react/tab-bar/tab-bar.props.ts                   (variant)
├── src/react/tab-bar/tab-bar.tsx                        (floating look, spacer)
├── src/react/tab-bar/__tests__/tab-bar.test.tsx         (new cases)
├── src/native/tab-bar/tab-bar.tsx                       (header comment)
└── README.md                                            (the web form)
packages/design-system/showcase/
├── src/registry/components/free/tab-bar.ts
├── assets/lang/en/showcase.json
├── assets/lang/ar/showcase.json
└── api/react/free/tab-bar.json                          (generated)
apps/playground/
├── src/demos/free/tab-bar/three.tsx                     (new)
├── src/demos/free/tab-bar/docked.tsx                    (new)
├── src/demos/free/tab-bar/tab-bar-keys.constant.ts
└── e2e/__tests__/tab-bar.e2e.test.ts                    (new)
apps/docs/src/docs/adr/
└── 0317-stackra-ui-wave-6-shell-and-routing-props-vocabulary.mdx   (amendment, after the approval)
.changeset/
└── ui-tab-bar-floating-pill.md                          (new)
```

## Data models and migrations

none

## Contracts

`TabBarVariant` (`floating`, `docked`) is a new export of `@stackra/ui/contracts`. The web `TabBarProps` gains
`variant?: TabBarVariant`. `TabBarContractProps` keeps its shape; only its comment changes (C3). The native
`TabBarProps` do not change.

## Error handling

none: a rendering component with no runtime failure path. The material's fallbacks (`web.css:1874-1972`) cover
missing `backdrop-filter`, missing `color-mix()`, reduced transparency, more contrast and forced colours.

## Security and tenancy

none

## Testing strategy

- AC-001, AC-002, AC-005, AC-006: `ui/src/react/tab-bar/__tests__/tab-bar.test.tsx` (jsdom): the default variant,
  the docked classes, the current lozenge and no `text-muted`, the spacer only when fixed and hidden from the
  accessibility tree. Each case carries `@covers sta-3125:FR-*` and `sta-3125:AC-*`.
- AC-003, AC-004, AC-007, AC-009: `apps/playground/e2e/__tests__/tab-bar.e2e.test.ts` (Playwright): box sizes at 320,
  360 and 402 px; the order in Arabic; a border under emulated forced colours; solid under emulated reduced
  transparency.
- AC-008: the same file runs axe in the four material modes (`?material=`), light and dark, English and Arabic; the
  generic sweep in `playground.e2e.test.ts` stays.
- AC-010: `git grep -n "no web form"` (SC-003).
- SC-004: by hand in Safari on the iOS 26.5 simulator, as a page and as a home-screen app, because Chromium cannot
  emulate a safe-area inset.
- The tests run later on the box (label `needs-testing`); nothing installs or tests on a workstation.

## Rollout

One changeset, `.changeset/ui-tab-bar-floating-pill.md`, `"@stackra/ui": minor`: the new `variant`, the floating
default and how to keep the earlier bar (`variant="docked"`). It also says that labels that are not current are now
`foreground` in both variants. `@stackra/showcase` is private and needs none.

## Partial-failure ordering

The enum, the component, its tests, the showcase, the demos, the e2e test, the comments, the ADR amendment and the
changeset land in one pull request. If the pull request does not merge, nothing has changed.

## Delegation and risk plan

One session, one branch. Nothing starts before the owner's Planned approval; then tasks.md, then the code. Risks the
build carries:

- A bottom toast and a `Fab` overlap the pill: `ToastProvider` lifts for a `Fab` only (`toast-provider.tsx:34,49`) and
  the `Fab` sits at `bottom-4` (`fab.tsx:30`). The build files a follow-up: the fixed `TabBar` registers itself as
  the `Fab` does (`FLOATING_FABS`), so both clear it.
- A focused link mid-page can scroll under the fixed pill (WCAG 2.2 SC 2.4.11). The README tells apps to set
  `scroll-padding-block-end` to the clearance. The build files a follow-up: an `AppShell` tab bar slot that owns the
  clearance and the scroll padding.
- `env(safe-area-inset-bottom)` is 0 without `viewport-fit=cover`, and no app HTML in this repository sets it. The
  build files a follow-up: the generated web entry of ADR 0295 sets `viewport-fit=cover`.
- An app with `collapseBelow="lg"` shows neither bar nor column between `md` and `lg` (`tab-bar.tsx:35`,
  `app-shell.tsx:33-38`). The build files a follow-up: `TabBar` takes the shell's `collapseBelow`.
- In `docked`, labels that are not current turn from muted to foreground; the changeset says so.

## ADRs

ADR 0302 (decision 3), ADR 0317 (decisions 4, 6 and 7), ADR 0320 (decisions 4, 8 and 11), ADR 0501 (section 9),
ADR 0060, ADR 0061 (decision 2), ADR 0502 (decisions 2 and 4). No new ADR.

The ADR 0317 amendment is applied with the code after the Planned approval, carrying the approval's date in place of
`<approval date>`. Its front matter description becomes "Accepted · 2026-10-24 · amended 2026-10-28, `<approval date>`".
Proposed text, appended after the amendment of 2026-10-28:

```text
## Amendment <approval date>: the web TabBar is a floating pill

Owner-approved on <approval date> (STA-3125). On 2026-12-03 the owner wrote, about the phone app's bar: "for the
mobile app navigation bar, it should be liquid glass and it should be pilled". The same day the owner accepted the
lead session's recommendation that the library's web `TabBar` become a floating pill too, and confirmed the design at
the Planned approval of the STA-3125 spec. Decisions 1 to 6, 8 and 9 are unchanged; decision 7 is read with these
rows.

1. **`TabBar` has a web form.** Decision 7 said it had none. The web `TabBar`, built under STA-1371 at the owner's
   request of 2026-10-29, takes the shared `TabBarContractProps` and lists the first five `items` below `md`, where
   the Sidebar's column is gone; from `md` up it is hidden.
2. **The web `TabBar` floats as a pill by default.** `variant` (`TabBarVariant`: `floating`, the default, or
   `docked`) is web only, as `position` is; the native `TabBar` takes no `variant`, and its page says so. `floating`
   is a fully rounded capsule (`--radius-pill`) 62 px high that hugs its tabs, clears the side edges by at least
   20 px and the bottom by the larger of 20 px and the bottom safe-area inset less 14 px. The current tab sits on an
   `accent-soft` lozenge 54 px high, in `accent-soft-foreground`, and every tab stays at least 56 px high. `docked`
   is the earlier full-width bar.
3. **The material is unchanged.** Both looks ask for the `tab-bar` role
   ([0501](/adr/0501-tokens-v2-one-theme-schema-drives-every-visual-value-on-web-and-native) section 9). The Stackra
   theme stays `studio` and `solid` ([0320](/adr/0320-stackra-brand-glass-material-and-the-showcase-stage)
   decision 8), so its pill is opaque until a theme or an app chooses a glass material. Tab labels are
   `foreground`, never `muted`, because the role draws the glass level (0320 decision 4).
4. **A fixed bar clears its own space.** A `fixed` `TabBar` draws an empty, hidden block of its height and offset
   below `md`, so a page that scrolls the document ends above it; a page that scrolls inside its own container pads
   itself.
```

## Docs

ADR 0317 (the amendment above, after the approval); `packages/design-system/ui/README.md` (the web form, `variant`,
the clearance and `scroll-padding-block-end`); the showcase registry text in English and Arabic; the changeset. There
is no generated docs page for `TabBar` yet (`apps/docs/src/docs/design-system.mdx:62-68`).

## Complexity tracking

none

## Open questions

None.
