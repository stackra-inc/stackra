/**
 * Stackra file contract:
 * Purpose: the Strata theme, Stackra's own look (ADR 0537, STA-3192): lines instead of fills, one warm signal, square
 *          geometry, mono for facts. Its values are ADR 0537 decisions 2, 4 and 6 at source: the colour table, corners
 *          through `radius.steps`, 28, 32 and 40px controls through the height tokens, the dense type scale, durations
 *          of 120 to 160ms on `ease-out` and critically damped springs. They come from the design kit prototype
 *          (`theme-lab/strata.css`, commit `5e9015f`, see `ORIGIN.md`), and the theme's test holds every colour to a
 *          frozen in-code snapshot of the ADR's table and every pair of `STRATA_CONTRAST_PAIRS` to its minimum. Each hex
 *          is derived from its oklch value (`oklchToHex`), never typed, so the two cannot disagree.
 * Boundary: data only, and opt-in: an app imports `themes/strata/web.css` or builds on `STRATA_THEME`; the stackra theme
 *          is unchanged (ADR 0537 decision 10, 0.34). It is written as a full theme, not as a patch over
 *          `STACKRA_THEME`, so the 0.35 release can move these values into the default theme without a loop; the
 *          blocks both themes hold at one value are neutral constants each imports (`SHARED_THEME_BLOCKS`,
 *          `accessibilityModes`), never the other theme. What
 *          ADR 0537 leaves out keeps the stackra theme's value (status colours, the steel accent and its hover and
 *          pressed steps, the link's achromatic reading, the champagne core of ADR 0520, the banners, the charts, the
 *          fonts, the spacing and the haptics); the theme's test holds each of those to the stackra theme. The theme
 *          sets `layout.look: "line"`: the component rules of the line look are written by `renderLineLookCss`
 *          (steps 5 and 6) and are empty until then. Champagne is the one warm signal: the focus ring, the selected
 *          marker, the checked fill and, in dark, the main action (`action` and its steps, new palette roles).
 *          Native takes this theme's colours, corners and motion through `STRATA_NATIVE_THEME`, which keeps the
 *          stackra theme's native type sizes and control heights (decision 9).
 * Runtime: isomorphic
 * Governing contract: ADR 0537 (Stackra's look is Strata); ADR 0302 (Stackra Design System); ADR 0463 (the steel accent
 *          stays for what reads it); ADR 0501 (tokens v2); ADR 0520 (the champagne core, never retuned); ADR 0340
 *          (decisions 8 and 9).
 */
import type { ColorToken } from "#contracts/types/color-token.type";
import { SHARED_THEME_BLOCKS as SHARED } from "#core/constants/shared-theme-blocks.constant";
import { accessibilityModes } from "#core/functions/accessibility-modes.function";
import { defineTheme } from "#core/functions/define-theme.function";
import { oklchColour as color } from "#core/functions/oklch-colour.function";
import { oklchToHex } from "#core/functions/oklch-to-hex.function";

// What ADR 0537 leaves at the stackra theme's values comes from SHARED_THEME_BLOCKS and `accessibilityModes`, which
// both themes import (palette head and tail, the champagne core, status colours, fonts, the display style, the type
// scale, the layout frame, spacing, radius, motion cues, haptics, materials, icon stroke); this file never imports
// `STACKRA_THEME`.

/** A colour that is solid in light and clear in dark: the dark field takes the ground it sits on. */
const clearInDark = (light: string): ColorToken => ({
  light,
  dark: "transparent",
  hexLight: oklchToHex(light),
  hexDark: "#00000000",
});

const WHITE = "oklch(1 0 0)";
const INK_VALUE = "oklch(0.158 0.005 248)";

// Strata's text: ink in light, a warm paper at hue 122 in dark (ADR 0537 decision 2).
const FOREGROUND = color(INK_VALUE, "oklch(0.96 0.004 122)");
// The stackra theme's paper on ink, for the roles ADR 0537 leaves at their values (the steel accent's label): it sits on
// the steel, not on Strata's ground.
const INVERSE = color("oklch(0.972 0.004 122)", INK_VALUE);
// The warm greys (decision 2): light surfaces at hue 100, dark ones at hue 95 stepping 0.1, 0.14 and 0.18 above true
// black, so champagne reads as the same family.
const SURFACE_TERTIARY = color("oklch(0.95 0.003 100)", "oklch(0.18 0.004 95)");
// `label-foreground` is the third text level: a step below `muted`, 4.5:1 or more on every ground (decision 2). The
// placeholder of a field is the same level.
const LABEL = color("oklch(0.5 0.01 250)", "oklch(0.61 0.006 95)");
// ADR 0463: the steel accent stays for the accent status tone and the progress dots.
const ACCENT = color("oklch(0.546 0.03 252)", "oklch(0.77 0.03 252)");
// ADR 0520: `focus` is the champagne core's strong step (#5E4608 in light, #E2D8AF in dark), unchanged.
const CORE_STRONG = SHARED.corePalette["core-strong"];
// The material levels drawn flat: a rim, an inner depth or a specular of zero in both schemes.
const FLAT = { light: 0, dark: 0 } as const;
// ADR 0320's levels as the stackra theme sets them (MATERIAL_LEVELS), which Strata draws flat below.
const LEVELS = SHARED.materials.levels;

// One spring per settling time (critically damped, damping ratio 1.003 and 1.007: no overshoot). `springCurve` settles
// them in 140 and 160ms, the durations of ADR 0537 decision 6 for a small and a larger move.
const SPRING_140 = { stiffness: 5010, damping: 142, mass: 1 } as const;
const SPRING_160 = { stiffness: 3850, damping: 125, mass: 1 } as const;

// The overlay ring and its soft shadow: a shadow does not show on true black, so the dark ring is one step brighter than
// a hairline (decision 2).
const OVERLAY_LIGHT =
  "0px 0px 0px 1px oklch(0.91 0.004 100), 0px 8px 24px -8px oklch(0.158 0.005 248 / 0.16)";
const OVERLAY_DARK = "0px 0px 0px 1px oklch(0.28 0.005 95), 0px 12px 28px -8px oklch(0 0 0 / 0.6)";

/** The Strata theme: true black in dark, ink and champagne, 4px corners, a dense type scale and 120 to 160ms motion. */
export const STRATA_THEME = defineTheme({
  name: "strata",
  colors: {
    background: color("oklch(0.985 0.002 100)", "oklch(0 0 0)"),
    foreground: FOREGROUND,
    surface: color(WHITE, "oklch(0.1 0.002 95)"),
    "surface-foreground": FOREGROUND,
    "surface-secondary": color("oklch(0.97 0.003 100)", "oklch(0.14 0.003 95)"),
    "surface-secondary-foreground": FOREGROUND,
    "surface-tertiary": SURFACE_TERTIARY,
    "surface-tertiary-foreground": FOREGROUND,
    overlay: color(WHITE, "oklch(0.135 0.003 95)"),
    "overlay-foreground": FOREGROUND,
    muted: color("oklch(0.46 0.01 250)", "oklch(0.71 0.006 95)"),
    default: SURFACE_TERTIARY,
    "default-foreground": FOREGROUND,
    accent: ACCENT,
    "accent-foreground": INVERSE,
    ...SHARED.statusColours,
    // A hairline field on the ground: white in light and clear in dark, where it takes the surface under it.
    "field-background": clearInDark(WHITE),
    "field-foreground": FOREGROUND,
    "field-placeholder": LABEL,
    "field-border": color("oklch(0.6 0.008 250)", "oklch(0.5 0.006 95)"),
    // The kit's segment is white in light so the selected segment stands off its `default` track (a reading of the
    // table recorded under STA-3196); in dark it is the track's own grey, as in ADR 0537's table.
    segment: color(WHITE, "oklch(0.18 0.004 95)"),
    "segment-foreground": FOREGROUND,
    border: color("oklch(0.91 0.004 100)", "oklch(0.225 0.005 95)"),
    separator: color("oklch(0.94 0.003 100)", "oklch(0.17 0.004 95)"),
    focus: CORE_STRONG,
    link: FOREGROUND,
    // Behind a dialog on a true black page the scrim must be darker than the page's neighbours: today's dark backdrop
    // (oklch(0.08 0.004 248 / 0.6)) is lighter than black. Proposed by the ADR, shown to the owner at the playground.
    backdrop: color("oklch(0.158 0.005 248 / 0.4)", "oklch(0 0 0 / 0.7)"),
  },
  palette: {
    ...SHARED.brandPalette,
    // The soft accent is a neutral surface grey with the foreground on it, not steel (ADR 0537 decision 2): the selected
    // row, the quiet button and the tray read it.
    "accent-soft": color("oklch(0.965 0.004 100)", "oklch(0.14 0.003 95)"),
    "accent-soft-foreground": FOREGROUND,
    "label-foreground": LABEL,
    // The main action has its own roles (decision 2): ink in light, champagne with black words in dark. They are all four
    // or none (`defineTheme`), and `.button--core` reads them first when a theme defines them.
    action: color(INK_VALUE, "oklch(0.88 0.055 96)"),
    "action-hover": color("oklch(0.26 0.006 248)", "oklch(0.83 0.055 96)"),
    "action-pressed": color("oklch(0.34 0.006 248)", "oklch(0.78 0.052 96)"),
    "action-foreground": color("oklch(0.985 0.002 100)", "oklch(0 0 0)"),
    // ADR 0520 (brand rules §39): the six core roles are never retuned; `core` is for large display text and art only.
    ...SHARED.corePalette,
    // The signal, the amber and warning steps, the banners, the chart set and the assistant keep the stackra theme's values.
    ...SHARED.paletteRoles,
  },
  fontFamily: SHARED.fontFamily,
  // ADR 0537 decision 4: interface text 13/20, reading text 14/20, captions 12/16, headings 24, 20, 16, 14, 13 and 13px.
  // The Arabic twins are one pixel and 0.2 of line height above their Latin style (ADR 0303 decision 9). `display` is
  // the marketing size and stays the stackra theme's, and the `label` style is the mono label (11px, uppercase at
  // 0.04em, which the line look's rules set).
  typography: {
    display: SHARED.displayText,
    h1: {
      weight: 600,
      size: "24px",
      lineHeight: "1.3333",
      family: "display",
      letterSpacing: "-0.02em",
    },
    h2: {
      weight: 600,
      size: "20px",
      lineHeight: "1.4",
      family: "display",
      letterSpacing: "-0.015em",
    },
    h3: {
      weight: 600,
      size: "16px",
      lineHeight: "1.5",
      family: "display",
      letterSpacing: "-0.01em",
    },
    h4: {
      weight: 600,
      size: "14px",
      lineHeight: "1.4286",
      family: "display",
      letterSpacing: "0em",
    },
    h5: {
      weight: 600,
      size: "13px",
      lineHeight: "1.5385",
      family: "display",
      letterSpacing: "0em",
    },
    h6: {
      weight: 600,
      size: "13px",
      lineHeight: "1.5385",
      family: "display",
      letterSpacing: "0em",
    },
    body: { weight: 400, size: "14px", lineHeight: "1.4286", family: "sans", letterSpacing: "0em" },
    small: {
      weight: 400,
      size: "13px",
      lineHeight: "1.5385",
      family: "sans",
      letterSpacing: "0em",
    },
    caption: {
      weight: 500,
      size: "12px",
      lineHeight: "1.3333",
      family: "sans",
      letterSpacing: "0em",
    },
    mono: { weight: 400, size: "14px", lineHeight: "1.7", family: "mono", letterSpacing: "0em" },
    label: {
      weight: 500,
      size: "11px",
      lineHeight: "1.4545",
      family: "mono",
      letterSpacing: "0.04em",
    },
    "display-ar": {
      weight: 600,
      size: "52px",
      lineHeight: "1.3",
      family: "displayArabic",
      letterSpacing: "0em",
    },
    "h1-ar": {
      weight: 600,
      size: "25px",
      lineHeight: "1.5333",
      family: "displayArabic",
      letterSpacing: "0em",
    },
    "h2-ar": {
      weight: 600,
      size: "21px",
      lineHeight: "1.6",
      family: "displayArabic",
      letterSpacing: "0em",
    },
    "h3-ar": {
      weight: 600,
      size: "17px",
      lineHeight: "1.7",
      family: "displayArabic",
      letterSpacing: "0em",
    },
    "h4-ar": {
      weight: 600,
      size: "15px",
      lineHeight: "1.6286",
      family: "displayArabic",
      letterSpacing: "0em",
    },
    "h5-ar": {
      weight: 600,
      size: "14px",
      lineHeight: "1.7385",
      family: "displayArabic",
      letterSpacing: "0em",
    },
    "h6-ar": {
      weight: 600,
      size: "14px",
      lineHeight: "1.7385",
      family: "displayArabic",
      letterSpacing: "0em",
    },
    "body-ar": {
      weight: 400,
      size: "15px",
      lineHeight: "1.6286",
      family: "arabic",
      letterSpacing: "0em",
    },
    "small-ar": {
      weight: 400,
      size: "14px",
      lineHeight: "1.7385",
      family: "arabic",
      letterSpacing: "0em",
    },
    "caption-ar": {
      weight: 500,
      size: "13px",
      lineHeight: "1.5333",
      family: "arabic",
      letterSpacing: "0em",
    },
  },
  // Tailwind v4's own scale, as the stackra theme sets it; the metric figure is 20px at weight 500 (decision 4), which
  // the line look sets in mono. The interface steps (13px) are drawn by the line look's component rules, not by moving
  // the scale, so a utility keeps its meaning.
  typeScale: {
    ...SHARED.typeScale,
    sizes: {
      ...SHARED.typeScale.sizes,
      metric: { size: "1.25rem", lineHeight: "1.4", weight: 500, tracking: "-0.02em" },
    },
  },
  layout: {
    // The line look (ADR 0537 decision 5): the theme stylesheet writes the line rules, which are empty until steps 5 and 6.
    look: "line",
    spacing: "0.25rem",
    // 28, 32 and 40px on the 4px unit (decision 4), so density moves the controls with the padding.
    controlHeight: {
      sm: "calc(var(--spacing) * 7)",
      md: "calc(var(--spacing) * 8)",
      lg: "calc(var(--spacing) * 10)",
    },
    // The skeleton stays the shimmer (a gradient, which ADR 0537 rule 6 admits none of) until the owner says (open
    // question of STA-3196); LAYOUT_FRAME holds it with the rest of the shared frame.
    ...SHARED.layoutFrame,
    opacity: { disabled: "0.45", dimmed: "0.5", muted: "0.6", subtle: "0.4" },
    sizes: {
      // A table header and a table row 32px, the app header 48px (decision 4).
      "table-header": "calc(var(--spacing) * 8)",
      "app-header": "calc(var(--spacing) * 12)",
      ...SHARED.panelSizes,
    },
    zIndex: SHARED.zIndex,
    // The derived tokens the library computes on the root. The sidebar sits on the ground (decision 5), and the selection
    // is a neutral surface with the foreground on it (decision 2); the rest are the stackra theme's.
    regions: {
      sidebar: "background",
      "sidebar-foreground": "foreground",
      ...SHARED.levelRegions,
      selection: "surface-secondary",
      "selection-foreground": "foreground",
      "chart-single": "accent",
    },
  },
  locale: { mirrorIcons: true, digits: "latn" },
  spacing: SHARED.spacing,
  // Corners (decision 4): controls and tooltips follow the field radius (4px) and containers twice it (8px), both the
  // renderer's own roles; chips and badges are 4px square tags (the small 2px size is the line look's rule); avatars stay
  // round, which is the default pill.
  radius: {
    ...SHARED.radius,
    steps: { ...SHARED.radius.steps, chip: "4px", badge: "4px" },
  },
  // Surfaces are a one-pixel ring and no drop shadow; only overlays carry one soft shadow (decisions 2 and 5).
  shadows: {
    surface: {
      light: "0px 0px 0px 1px oklch(0.91 0.004 100)",
      dark: "0px 0px 0px 1px oklch(0.225 0.005 95)",
    },
    overlay: { light: OVERLAY_LIGHT, dark: OVERLAY_DARK },
    field: { light: "none", dark: "none" },
    raised: { light: "none", dark: "none" },
    pressed: { light: "none", dark: "none" },
    floating: { light: OVERLAY_LIGHT, dark: OVERLAY_DARK },
  },
  // ADR 0537 decision 6: a transition runs 120 to 160ms on ease-out (instant 120, fast 140, the rest 160, overlays and
  // toasts in 160 and out 120). The steps that are not a transition (a loop, a hold, a delay, a stagger, a count, an
  // attention move) keep the stackra theme's value.
  motion: {
    tick: { duration: "50ms", easing: "linear" },
    instant: { duration: "120ms", easing: "ease-out" },
    fast: { duration: "140ms", easing: "ease-out" },
    moderate: { duration: "160ms", easing: "ease-out" },
    base: { duration: "160ms", easing: "ease-out" },
    slow: { duration: "160ms", easing: "ease-out" },
    indicator: { duration: "160ms", easing: "ease-out" },
    ...SHARED.motionCues,
    reveal: { duration: "160ms", easing: "ease-out" },
    stagger: { duration: "40ms", easing: "linear" },
    slower: { duration: "160ms", easing: "ease-out" },
    "overlay-in": { duration: "160ms", easing: "ease-out" },
    "overlay-out": { duration: "120ms", easing: "ease-out" },
    "toast-in": { duration: "160ms", easing: "ease-out" },
    "toast-out": { duration: "120ms", easing: "ease-out" },
    "assistant-shimmer": { duration: "1600ms", easing: "linear" },
  },
  // Every easing is `ease-out` and every spring is critically damped, so nothing overshoots; `pressScale` 1 means no
  // shrink on press.
  animation: {
    easings: {
      standard: "ease-out",
      emphasized: "ease-out",
      enter: "ease-out",
      exit: "ease-out",
    },
    springs: {
      gentle: { ...SPRING_160 },
      snappy: { ...SPRING_140 },
      bouncy: { ...SPRING_140 },
      follow: { ...SPRING_160 },
      settle: { ...SPRING_160 },
      flip: { ...SPRING_160 },
      morph: { ...SPRING_160 },
      default: { ...SPRING_160 },
      sheet: { ...SPRING_160 },
    },
    pressScale: 1,
    enterDistance: "8px",
  },
  haptics: SHARED.haptics,
  // ADR 0501, accessibility modes, as the stackra theme sets them; the focus ring in more contrast is Strata's text.
  accessibility: accessibilityModes(FOREGROUND),
  // ADR 0320's levels as the stackra theme sets them, drawn flat: no rim, no specular and no inner depth (the plan's
  // "material rim and specular 0"). The levels stay the opt-in glass for a product that asks for it; product UI is solid.
  materials: {
    ...SHARED.materials,
    // Each level keeps its fill, blur and saturation; the rim, the specular and the inner depth are zero (FLAT).
    levels: {
      ...LEVELS,
      "ultra-thin": { ...LEVELS["ultra-thin"], rim: FLAT },
      glass: {
        ...LEVELS.glass,
        rim: FLAT,
        specular: 0,
        innerDepth: { y: "1px", blur: "2px", alpha: FLAT },
      },
      "glass-clear": { ...LEVELS["glass-clear"], rim: FLAT, specular: 0 },
    },
  },
  iconStroke: SHARED.iconStroke,
});
