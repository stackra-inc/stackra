<!-- Stackra file contract. Purpose: the @stackra/tokens package guide (the theme schema, the stackra theme and its CSS). Boundary: documentation of packages/design-system/tokens only. Runtime: documentation. Governing contract: ADR 0302, ADR 0340, ADR 0463, ADR 0537. -->

# @stackra/tokens

Stackra Design System tokens: the theme schema, the default stackra theme and its HeroUI web and Uniwind native CSS.

**Tier:** `tier:lib` (`packages/design-system/tokens`). Part of the Stackra Design System (ADR 0302), laid out in the
programming model v3 (ADR 0294, 0295).

A theme is one typed object: the HeroUI colour roles for light and dark (oklch, with the sRGB hex derived from it), a
brand palette, font stacks,
type scale, spacing, radii, shadows and motion. `defineTheme` checks it; `renderWebCss` and `renderNativeCss` turn it
into the CSS custom properties HeroUI v3 (web) and HeroUI Native with Uniwind (native) read. The `stackra` theme is the
default; the `strata` theme (ADR 0537) is the line look, opt-in until 0.35; a product brings its own brand as its own theme.

## Use the stackra theme

```css
/* Web: Tailwind v4 + HeroUI v3, outside any cascade layer, after HeroUI */
@import "tailwindcss";
@import "@heroui/styles";
@import "@stackra/tokens/fonts/fonts.css";
@import "@stackra/tokens/themes/stackra/web.css";
```

```css
/* Native: the Uniwind entry CSS, after HeroUI Native */
@import "tailwindcss";
@import "uniwind";
@import "heroui-native/styles";
@import "@stackra/tokens/themes/stackra/native.css";
```

Both files also draw HeroUI's Typography in the theme's type scale. The web file does it in one `@layer components`
block that restyles `.typography--h1` to `.typography--body-xs` from the `h1` to `h6`, `body`, `small` and `caption`
tokens (with `:where(:lang(ar))` twins from the `-ar` tokens, and the weight modifiers restated after them). The native
file writes `.text__root--type-*` in absolute px for HeroUI Native's text, and one `.type-<token>-ar` class per Arabic
twin for `@stackra/ui`'s native Text to add. `defineTheme` therefore wants each type style's `size` in px, its
`lineHeight` unitless or in px, and its `letterSpacing` zero, in `em` or in px.

The web file switches modes the HeroUI way: light on `:root` and `[data-theme="light"]`, dark on `.dark` and
`[data-theme="dark"]`. The native file defines the same variables in Uniwind's `@variant light` and `@variant dark`;
switch with `Uniwind.setTheme`. It also writes the palette as Uniwind colours (`--color-<name>`), so a theme's own
accent steps (`accent-soft`, `accent-soft-foreground`, `accent-hover`) replace HeroUI Native's `color-mix` defaults
as they do on the web, and the rest are classes such as `bg-accent-pressed`. The web file registers the same names in
Tailwind's `@theme inline`, so `text-core-strong` or `bg-chart-1` work on both. The stackra theme's champagne core
(`core`, `core-strong`, `core-hover`, `core-pressed`, `core-soft`, `core-foreground`; ADR 0520) is drawn on the web by
`.button--core`, HeroUI's primary on the core, which falls back to the accent in a theme without one. Expo cannot load woff2, so native text uses the system face until TTF builds of the
fonts are added.

### Raster fonts

`@stackra/tokens/fonts/raster/` holds TTF builds of the theme's regular and bold faces (`Geist-Regular.ttf`,
`Geist-Bold.ttf`, `IBMPlexSansArabic-Regular.ttf`, `IBMPlexSansArabic-Bold.ttf`; SIL OFL, see `../OFL-*.txt`) for
renderers that read no WOFF2: the share cards a docs site renders at build time (`@stackra/seo` `renderOgImage` with
`fonts`), PDFs and canvases. The browser keeps loading the WOFF2 files through `fonts.css`.

## Use the Strata theme (opt-in)

Strata is Stackra's own look (ADR 0537): lines instead of fills, ink and one warm champagne signal, 4px square geometry,
a dense type scale and 120 to 160ms motion. It is a theme, not an attribute: change one import and nothing else.

```css
/* Web: in place of themes/stackra/web.css */
@import "@stackra/tokens/themes/strata/web.css";
```

```css
/* Native: in place of themes/stackra/native.css */
@import "@stackra/tokens/themes/strata/native.css";
```

In code, build a brand on `STRATA_THEME` as you would on `STACKRA_THEME` (see "Bring your own theme"), and hold it with
`checkTheme(STRATA_THEME, STRATA_CONTRAST_PAIRS)`. The stackra theme is unchanged, so an app that does not import
Strata draws exactly as before.

What Strata sets, in short (the colour table and the pairs are in ADR 0537 decisions 2 and 3 and are held by
`strata-theme.constant.test.ts`):

- **Colour.** True black in dark (`oklch(0 0 0)`) with surfaces stepping 0.1, 0.14 and 0.18, warm greys, `focus` on the
  champagne `core-strong`, and neutral `accent-soft` and `selection`. `label-foreground` (the third text level) and the
  four action roles `action`, `action-hover`, `action-pressed` and `action-foreground` are new palette roles; the main
  action is ink in light and champagne with black words in dark. The six core roles are ADR 0520's, unchanged.
- **Shape and size.** Corners through `radius.steps` (4px controls, chips and badges, 8px containers, round avatars),
  controls of 28, 32 and 40px, 32px table rows, a 48px app header, disabled opacity 0.45, no press shrink.
- **Type.** Interface text 13/20, reading text 14/20, captions 12/16, headings 24, 20, 16, 14, 13 and 13px, the mono
  label at 11px and 0.04em, the metric figure 20px at weight 500; the Arabic twins are one pixel and 0.2 of line height
  above.
- **Motion.** Transitions of 120 to 160ms on `ease-out`, critically damped springs that settle in 140 to 160ms without
  a bounce. Loops, holds and delays keep the stackra values.
- **Line look.** `layout.look` is `"line"`. The component rules (buttons, fields, tags, tabs, tables, structure) arrive in
  the 0.34 line-look steps, so until then the stylesheet carries Strata's tokens and the rules every theme gets (the type scale, the radius roles,
  the main action's `.button--core`, which reads the four action roles first).

The native stylesheet takes Strata's colours, corners and motion and keeps the stackra theme's native type sizes, control
heights and 44px touch target (13px text is too small on a phone). It is rendered from `STRATA_NATIVE_THEME`, not from
`STRATA_THEME`.

## Font stacks and the display faces

`fontFamily` holds five stacks, each a CSS `font-family` list, rendered on the web as custom properties:

| Key             | Custom property         | Sets                                    | When absent        |
| --------------- | ----------------------- | --------------------------------------- | ------------------ |
| `sans`          | `--font-sans`           | Latin body and UI text                  | required           |
| `mono`          | `--font-mono`           | code, labels and figures                | required           |
| `arabic`        | `--font-arabic`         | Arabic body text, and `:lang(ar)` pages | required           |
| `display`       | `--font-display`        | Latin headings and display text         | the `sans` stack   |
| `displayArabic` | `--font-display-arabic` | Arabic headings and display text        | the `arabic` stack |

The stackra theme sets its `display` and `h1` to `h6` styles in `display`, and their `-ar` twins in `displayArabic`, so
HeroUI's headings (`.typography--h1` to `--h6`) follow a brand's display faces; body, small and caption stay in `sans`
and `arabic`. The stackra theme leaves both display stacks out, so its headings are Geist and IBM Plex Sans Arabic.
`fontStackOf(theme, family)` gives a family's stack with those defaults applied; `FONT_FAMILY_VARIABLES` names each
family's property. The native file registers the two display faces in `@theme` as `--font-display` and
`--font-display-arabic` (Uniwind's `font-display` and `font-display-arabic` classes), each the first family of its
stack, because React Native sets one family.

A brand's `theme.json` (a `stackra.theme-diff/2` file) names its faces under `changes.fontFamily` with the keys of
brand rules §33: `display`, `displayArabic`, `sans` (only when not Geist), `sansArabic` (only when not IBM Plex Sans
Arabic) and `mono`. `parseThemeJson` reads `sansArabic` as the `arabic` stack (through `TOKEN_PATH_ALIASES`), and a key
the file leaves out keeps the base theme's stack.

## Bring your own theme

```ts
import {
  defineTheme,
  oklchToHex,
  renderNativeCss,
  renderWebCss,
  STACKRA_THEME,
} from "@stackra/tokens";

const color = (light: string, dark: string) => ({
  light,
  dark,
  hexLight: oklchToHex(light),
  hexDark: oklchToHex(dark),
});

export const ACME_THEME = defineTheme({
  ...STACKRA_THEME,
  name: "acme",
  colors: { ...STACKRA_THEME.colors, accent: color("oklch(0.55 0.2 260)", "oklch(0.7 0.16 260)") },
});

const webCss = renderWebCss(ACME_THEME); // write it to a .css file at build time
```

Derive each hex with `oklchToHex` rather than typing it: a typed hex drifts from the oklch the browser paints.
`contrastRatio(hexA, hexB)` gives the WCAG 2 ratio of two opaque colours. `motionTiming(theme, "reveal")` gives a motion
step as numbers (milliseconds and cubic-bezier control points), the form web Motion and native Reanimated play, so both
platforms animate with the theme's own steps (ADR 0329).

`defineTheme` throws `InvalidThemeError` (a validation `Refusal`, code `invalid_theme`, details `themeName` and
`problems`) listing every missing role, empty
value, bad hex, non-kebab token name, two tokens that would write the same CSS custom property (a palette entry named
`radius` or `space-1`, say), and every value outside its kind's grammar. The grammars are allow-lists (a colour is hex,
`oklch()`, `oklab()`, `rgb()`, `hsl()`, `var()` or a few keywords; a length is a number with `px`, `rem`, `em` or `%`;
a font stack is family names; a shadow is lengths, colours and `inset`; a duration is `ms` or `s`; an easing is a
keyword, `cubic-bezier()`, `steps()` or `linear()`), so no value can escape its CSS declaration.

## The surface ladder and the feedback family

Every theme carries two sets of rules by default (STA-3748), on the web and on native, so a product theme gets them
without writing any CSS. A product theme changes its accent and its marks; the rules follow, because every default names
a colour the theme already paints.

**The surface ladder** says what sits on what: one page ground, the surfaces on it with one fine edge, hairlines
between rows inside a surface, and the tint of a hovered, chosen or pressed row (never a third grey).

| Property                 | Tailwind and Uniwind colour     | Default (`SURFACE_LADDER`)                             |
| ------------------------ | ------------------------------- | ------------------------------------------------------ |
| `--ground`               | `bg-ground`                     | `background`                                           |
| `--surface-edge`         | `border-surface-edge`           | `border`                                               |
| `--surface-hairline`     | `border-surface-hairline`       | `separator`                                            |
| `--surface-row-hover`    | `bg-surface-row-hover`          | the `selection` region at 45% in the surface           |
| `--surface-row-selected` | `bg-surface-row-selected`       | the `selection` region (the accent's soft tone, or Strata's neutral step) |
| `--surface-row-pressed`  | `bg-surface-row-pressed`        | the `selection` region                                 |

**The feedback family** gives toasts, alerts and notices one look. Each of its six statuses (`FeedbackStatus`: neutral,
success, warning, danger, ai, loading) has a mark (its icon or dot), a text colour, a soft fill and one edge:
`--feedback-<status>`, `--feedback-<status>-text`, `--feedback-<status>-fill` and `--feedback-<status>-edge`, each a
Tailwind and Uniwind colour as well. By default (`FEEDBACK_FAMILY`) success, warning and danger take HeroUI's soft
foreground as mark and text, its soft tone as fill and the status colour as edge (what an Alert, a soft Chip and a
toast bar paint today); neutral is the foreground on the default soft fill; `ai` has no colour of its own (the AI
mark's `assistant-name` and the assistant's glow as edge, on the neutral fill); `loading` is neutral with a muted mark. `@stackra/ui`
gives each status an icon and a word, so none is colour alone.

A theme overrides either set with `surfaces` or `feedback`; each value is a painted name (a role, a palette entry, a
`layout.regions` name or a colour HeroUI derives, such as `success-soft`) or a mix of two, which `defineTheme` checks:

```ts
export const ACME_THEME = defineTheme({
  ...STACKRA_THEME,
  name: "acme",
  surfaces: { ...SURFACE_LADDER, rowHover: { from: "selection", share: 30, with: "surface" } },
});
```

The web stylesheet writes them as aliases (`--ground: var(--background)`) in each scheme's block, so they recompute
under a nested `[data-theme]`. The native stylesheet writes a region as its role and a HeroUI derivation as its
`color-mix` for the scheme, so native paints what the web paints. Adding them changed no declaration of any existing
stylesheet: the stackra stylesheets, with the ladder's and the family's lines taken out, still hash to the release
they are pinned to (`render-web-css.function.test.ts`).

**Contrast.** `checkSurfaceContrast(theme)` reports, light and dark, every pair under its minimum: text and muted text at
4.5:1 on the ground, a surface and each row tint; the focus ring at 3:1 on the ground, a surface and a chosen row;
each status's text at 4.5:1 and its mark at 3:1 on a surface, on its own fill and on the overlay a toast floats on.
Fills are measured as painted, over the surface over the ground (`stackedRatio`). The edges and hairlines are
decorative: `surfaceFigures(theme, mode)` measures them, and the tests pin the stackra and Strata figures so a
palette change that moves one is argued, not drifted into. The stackra and Strata themes pass in both schemes:

| Theme   | Scheme | Ground to surface | Edge on surface | Edge on ground | Hairline | Chosen row |
| ------- | ------ | ----------------- | --------------- | -------------- | -------- | ---------- |
| stackra | light  | 1.08:1            | 1.41:1          | 1.30:1         | 1.26:1   | 1.19:1     |
| stackra | dark   | 1.06:1            | 1.62:1          | 1.72:1         | 1.22:1   | 1.30:1     |
| Strata  | light  | 1.04:1            | 1.31:1          | 1.25:1         | 1.19:1   | 1.09:1     |
| Strata  | dark   | 1.02:1            | 1.21:1          | 1.23:1         | 1.08:1   | 1.04:1     |

## Entry points

| Import                      | Holds                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@stackra/tokens`           | `STACKRA_THEME`, `STRATA_THEME`, `STRATA_NATIVE_THEME`, `STRATA_CONTRAST_PAIRS`, `MATERIAL_MODES`, `THEME_JSON_FORMATS`, `FONT_FAMILY_VARIABLES`, `defineTheme`, `fontStackOf`, `deriveTheme`, `diffTheme`, `mergeTheme`, `themeVariables`, `materialModeVariables`, `renderWebCss`, `renderNativeCss`, `themeToDtcg`, `exportThemeJson`, `exportThemeDiff`, `parseThemeJson`, `oklchToHex`, `contrastRatio`, `motionTiming`, `InvalidThemeError`, `TokensConfig`; the ladder and the family: `SURFACE_LADDER`, `FEEDBACK_FAMILY`, `SURFACE_VARIABLE_NAMES`, `surfaceVariables`, `checkSurfaceContrast`, `surfaceFigures`, `stackedRatio` |
| `@stackra/tokens/contracts` | the schema: `Theme`, `ColorToken`, `ThemeColors`, `ThemeMaterials`, `ThemeSurfaces`, `ThemeFeedback`, `ThemeFeedbackColours`, `ThemeColourRef`, `ColorRole`, `FeedbackStatus`, `MaterialLevel`, `MaterialMode`, `MotionTiming`, and the part types                                                                                                                                                  |
| `@stackra/tokens/node`      | `TokensModule`, the root module                                                                                                                                                                                                                                                                                                                                                                   |
| `@stackra/tokens/themes/*`  | `assets/public/themes/`: `stackra/web.css`, `stackra/native.css`, `strata/web.css`, `strata/native.css`                                                                                                                                                                                                                                                                                                                                  |
| `@stackra/tokens/fonts/*`   | `assets/public/fonts/`: Geist, Geist Mono, IBM Plex Sans Arabic (woff2), `fonts.css`, the OFL texts                                                                                                                                                                                                                                                                                               |
| `@stackra/tokens/assets/*`  | any file under `assets/`                                                                                                                                                                                                                                                                                                                                                                          |

`.` and `./contracts` name stand-in barrels (`src/core/index.ts`, `src/contracts/index.ts`) until `stackra gen` writes
the entry barrels (STA-339). `exports` point at source through the `@stackra/source` condition; `tsdown` builds `dist/`
for publishing (ADR 0025).

## The glass material

`Theme.materials` is the glass material of ADR 0320. It is for showcase and marketing surfaces; product UI stays
solid. The web stylesheet draws it as three classes:

| Class                                | Level     | Use                                                    |
| ------------------------------------ | --------- | ------------------------------------------------------ |
| `.material-thin`                     | `thin`    | small chrome without reading text: tiles, chips on art |
| `.material` (or `.material-regular`) | `regular` | bars, cards, panels with `foreground` text only        |
| `.material-thick`                    | `thick`   | anything with muted text: sheets, palettes, cards      |

Set the degree once on `<html data-material="…">`. With no attribute the stylesheet draws `glass`;
`@stackra/ui`'s `DesignSystemProvider` sets `solid` unless it is given another mode, so product UI is opaque:

- `solid`: opaque.
- `frosted`: a dense fill and a heavy blur.
- `glass`: the theme as written.
- `liquid`: a thinner fill, a lifted backdrop and a sheen along the top edge. The sheen takes the colour scheme's
  rim-light share, so it is bright on light and faint on dark. The `thick` level is solid in liquid.

Reduced transparency, more contrast and a browser without `backdrop-filter` all force `solid`; a browser without
`color-mix()` gets a static opaque material. Forced colours keep the edge. Reading text on the `regular` and `thick`
levels holds 4.5:1 over pure black and pure white in every mode and scheme (ADR 0320 decision 4); `thin` carries none.
Muted text holds it only on `thick`, so it never sits on `regular` or `thin`.
Never put the material behind a component sample; samples sit on `background`.

## Derive, export and import a theme

The Theme Studio in the playground is built on these; any tool can use them.

| Function                        | Does                                                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `deriveTheme(base, knobs)`      | a full, checked theme from an accent, a neutral hue and tint, a radius, the faces and a name                  |
| `themeVariables(theme)`         | the web custom properties, split into HeroUI's own and Stackra's additions, per mode (`renderWebCss` uses it) |
| `exportThemeJson(theme)`        | `stackra.theme/1`: the theme and its custom properties                                                        |
| `diffTheme` / `exportThemeDiff` | `stackra.theme-diff/1`: only the leaves that differ from a base                                               |
| `mergeTheme(base, diff)`        | applies a diff, dropping unsafe keys, and checks the result                                                   |
| `parseThemeJson(text, base)`    | reads either export or a bare theme, size-capped and checked; throws `InvalidThemeError` with the reasons     |
| `themeToDtcg(theme)`            | W3C design tokens (DTCG) for Figma and Style Dictionary                                                       |

## Generated stylesheets

`assets/public/themes/stackra/{web,native}.css` are the renderers' output for `STACKRA_THEME`, and
`assets/public/themes/strata/web.css` and `strata/native.css` the output for `STRATA_THEME` and `STRATA_NATIVE_THEME`
(the native file is rendered from the native form, see above), committed so apps can `@import` them. The renderer tests
and the Strata theme test compare each file with its output byte for byte. After changing a theme or a renderer,
regenerate all four:

```sh
pnpm --filter @stackra/tokens exec vitest run -u
```

## The stackra theme

The oklch values come unchanged from the approved Stackra brand kit 0.1.0, which `@stackra/brand` vendored until ADR 0302
retired it. The kit's token reports sit in `assets/data/stackra/` (`resolved`, `contrast`, `separation` and their
sources); the tests hold the theme to them: the resolved colours, every WCAG minimum in the contrast report, and an
achromatic link and signal. Every hex is derived from its oklch value; the kit's own hex labels for the HeroUI base roles
(surfaces, status colours, borders) did not match their oklch and are not used. The contrast report was computed from
the oklch values, so it holds. The accent is the brand's **neutral steel** (ADR 0463, brand rules §31, superseding ADR 0319's
steel blue): oklch hue 252 at chroma 0.03 or less, copied from the brand's `brands/stackra/tokens` and held to its hex
values by the theme test; the link and the signal stay neutral.

| Role                     | Light                             | Dark                              |
| ------------------------ | --------------------------------- | --------------------------------- |
| `accent`, `focus`        | `#647282` `oklch(0.546 0.03 252)` | `#A7B6C7` `oklch(0.77 0.03 252)`  |
| `accent-hover`           | `#576574` `oklch(0.5 0.03 252)`   | `#97A6B7` `oklch(0.72 0.03 252)`  |
| `accent-pressed`         | `#495766` `oklch(0.45 0.03 252)`  | `#8897A8` `oklch(0.67 0.03 252)`  |
| `accent-soft`            | `#E6ECF3` `oklch(0.94 0.012 252)` | `#262C33` `oklch(0.29 0.015 252)` |
| `accent-soft-foreground` | `#3C4958` `oklch(0.4 0.03 252)`   | `#CED9E5` `oklch(0.88 0.02 252)`  |

Paper on the accent is 4.53:1 (light) and ink on the dark accent 9.42:1; `accent-soft-foreground` on `accent-soft` is
7.72:1 and 9.85:1. Being near grey, the accent is no longer a hue-separation subject (ADR 0463 decision 2). On the web the quiet button variants (secondary, tertiary, outline, ghost on hover) and the
close button sit on the control fill (the thick level, floored at the frosted floor, with no backdrop filter); the primary stays solid in the accent. The kit predates HeroUI's `segment` role, so the theme aliases it
to white in light and graphite-700 in dark.

One documented deviation from the kit: the light `--muted` (and so `--field-placeholder`) is `oklch(0.49 0.01 250)`, not the
kit's `oklch(0.5 0.01 250)`, so muted text keeps 4.5:1 on tinted surfaces such as soft chips (owner decision 2026-10-23,
STA-403). The kit's resolved and contrast reports carry the new value and ratios, recomputed with `oklchToHex` and
`contrastRatio`.

The logos, marks, icons and other brand assets moved to the docs app (`apps/docs/src/assets/brand/`), all rights
reserved under their `NOTICE` (ADR 0024). The fonts keep their SIL Open Font License, whose texts sit beside them.

## Tasks

| Task            | Command                                         |
| --------------- | ----------------------------------------------- |
| `build`         | `tsdown`                                        |
| `typecheck`     | `tsc --noEmit`                                  |
| `lint`          | `oxlint .`                                      |
| `test`          | `vitest run`                                    |
| `test:coverage` | `vitest run --coverage` (shared gate: 80/80/70) |
| `format`        | `oxfmt --write .`                               |
| `format:check`  | `oxfmt --check .`                               |
| `clean`         | `rm -rf dist coverage .turbo`                   |

Run one with `pnpm turbo run <task> --filter=@stackra/tokens`.
