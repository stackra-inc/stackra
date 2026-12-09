/**
 * Stackra file contract:
 * Purpose: the stackra theme, the default theme of the Stackra Design System. Its oklch values come unchanged from
 *          the approved Stackra brand kit 0.1.0, which @stackra/brand vendored until it was retired; the theme's test
 *          holds every colour to a frozen in-code snapshot of them and every WCAG minimum of the kit's contrast report
 *          to `STACKRA_CONTRAST_PAIRS` (ADR 0340 decision 8). One documented deviation: light `muted` is 0.49, not the
 *          kit's 0.5 (owner decision 2026-10-23). Each hex is derived from its oklch value (`oklchToHex`), never
 *          typed, so the two cannot disagree.
 * Boundary: data only. The accent is the brand's neutral steel (ADR 0463, superseding ADR 0319 decision 1; brand
 *          rules §31): the accent, its hover, pressed and soft steps and the focus ring sit at oklch hue 252 and chroma
 *          0.03 or less, with paper or ink on the accent at 4.5:1 or more; the link and the signal stay neutral.
 *          The champagne core (`core`, `core-strong`, its hover, pressed and soft steps and `core-foreground`) sits in
 *          this theme's palette only (ADR 0520, brand rules §39): `core` is for large display text and art (3:1 on the
 *          page), `core-strong` for small text, fills and focus.
 *          Graphite carries the neutral states and, as an alias, the dark `segment` role. The environment banners and the chart set are ADR 0340 decision 9's
 *          tokens. The theme names no product or family (decision 8): the amber bar a mark draws is `amber-strong`.
 *          The display text and the headings (display, h1 to h6 and their Arabic twins) are set in the `display` and
 *          `displayArabic` stacks, which this theme leaves to their defaults (Geist and IBM Plex Sans Arabic), so a
 *          brand that sets its display faces changes its headings (STA-1386, brand rules §33).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0024 (the brand assets stay all rights reserved); ADR 0340
 *          (decisions 8 and 9); ADR 0463 (the neutral steel accent; ADR 0319 decisions 2 and 3 stand); ADR 0520 (the
 *          champagne core).
 */
import { SHARED_THEME_BLOCKS as SHARED } from "#core/constants/shared-theme-blocks.constant";
import { accessibilityModes } from "#core/functions/accessibility-modes.function";
import { defineTheme } from "#core/functions/define-theme.function";
import { oklchColour as color } from "#core/functions/oklch-colour.function";

// The blocks ADR 0537 keeps at this theme's values live in their own constants, read here through SHARED_THEME_BLOCKS
// (palette head and tail, the champagne core, status colours, fonts, the display style, the type scale, the layout
// frame, spacing, radius, motion cues, haptics, materials, icon stroke) and `accessibilityModes`, so the Strata theme
// reads the same values without importing this theme.

const WHITE = "oklch(1 0 0)";
const GRAPHITE_700 = "oklch(0.38 0.009 248)";

const FOREGROUND = color("oklch(0.158 0.005 248)", "oklch(0.972 0.004 122)");
const INVERSE = color("oklch(0.972 0.004 122)", "oklch(0.158 0.005 248)");
const MUTED = color("oklch(0.49 0.01 250)", "oklch(0.72 0.008 250)");
// ADR 0463 (brand rules §31): neutral steel, #647282 light and #A7B6C7 dark. Paper on it is 4.53:1 (light), ink on it
// 9.42:1 (dark).
const ACCENT = color("oklch(0.546 0.03 252)", "oklch(0.77 0.03 252)");

/** The stackra theme: a neutral steel accent, Geist and IBM Plex Sans Arabic, a 4px spacing step and a 0.25rem radius. */
export const STACKRA_THEME = defineTheme({
  name: "stackra",
  colors: {
    background: INVERSE,
    foreground: FOREGROUND,
    surface: color("oklch(1 0 0)", "oklch(0.195 0.006 250)"),
    "surface-foreground": FOREGROUND,
    "surface-secondary": color("oklch(0.955 0.004 110)", "oklch(0.235 0.007 250)"),
    "surface-secondary-foreground": FOREGROUND,
    "surface-tertiary": color("oklch(0.935 0.004 110)", "oklch(0.285 0.007 250)"),
    "surface-tertiary-foreground": FOREGROUND,
    overlay: color("oklch(1 0 0)", "oklch(0.215 0.006 250)"),
    "overlay-foreground": FOREGROUND,
    muted: MUTED,
    default: color("oklch(0.935 0.004 110)", "oklch(0.285 0.007 250)"),
    "default-foreground": FOREGROUND,
    accent: ACCENT,
    "accent-foreground": INVERSE,
    ...SHARED.statusColours,
    "field-background": color("oklch(1 0 0)", "oklch(0.235 0.007 250)"),
    "field-foreground": FOREGROUND,
    "field-placeholder": MUTED,
    "field-border": color("oklch(0.6 0.008 250)", "oklch(0.56 0.008 250)"),
    // The kit predates HeroUI's segment role, so it aliases two kit colours: white in light, as HeroUI's default, and
    // graphite-700 in dark, so the selected segment stands above the `default` track as HeroUI's dark segment does.
    segment: color(WHITE, GRAPHITE_700),
    "segment-foreground": FOREGROUND,
    border: color("oklch(0.885 0.005 110)", "oklch(0.35 0.008 250)"),
    separator: color("oklch(0.92 0.004 110)", "oklch(0.27 0.007 250)"),
    focus: ACCENT,
    link: FOREGROUND,
    backdrop: color("oklch(0.158 0.005 248 / 0.4)", "oklch(0.08 0.004 248 / 0.6)"),
  },
  palette: {
    ...SHARED.brandPalette,
    "accent-soft": color("oklch(0.94 0.012 252)", "oklch(0.29 0.015 252)"),
    "accent-soft-foreground": color("oklch(0.4 0.03 252)", "oklch(0.88 0.02 252)"),
    // ADR 0520 (brand rules §39): the champagne core beside the steel accent; `core` for large display text and art only.
    ...SHARED.corePalette,
    ...SHARED.paletteRoles,
  },
  // No display stacks: they default to sans and arabic, and a brand's theme.json sets its own (brand rules §33).
  fontFamily: SHARED.fontFamily,
  typography: {
    display: SHARED.displayText,
    h1: {
      weight: 600,
      size: "40px",
      lineHeight: "1.1",
      family: "display",
      letterSpacing: "-0.03em",
    },
    h2: {
      weight: 600,
      size: "28px",
      lineHeight: "1.2",
      family: "display",
      letterSpacing: "-0.02em",
    },
    h3: {
      weight: 600,
      size: "20px",
      lineHeight: "1.3",
      family: "display",
      letterSpacing: "-0.015em",
    },
    // h4 to h6 are ADR 0303 decision 9: HeroUI's own h4 is 20px, the size of our h3, so the scale defines its tail.
    h4: {
      weight: 600,
      size: "18px",
      lineHeight: "1.4",
      family: "display",
      letterSpacing: "-0.01em",
    },
    h5: { weight: 600, size: "16px", lineHeight: "1.5", family: "display", letterSpacing: "0em" },
    h6: { weight: 600, size: "14px", lineHeight: "1.5", family: "display", letterSpacing: "0em" },
    body: { weight: 400, size: "16px", lineHeight: "1.6", family: "sans", letterSpacing: "0em" },
    small: { weight: 400, size: "14px", lineHeight: "1.5", family: "sans", letterSpacing: "0em" },
    caption: { weight: 500, size: "12px", lineHeight: "1.4", family: "sans", letterSpacing: "0em" },
    mono: { weight: 400, size: "14px", lineHeight: "1.7", family: "mono", letterSpacing: "0em" },
    label: {
      weight: 500,
      size: "11px",
      lineHeight: "1.4",
      family: "mono",
      letterSpacing: "0.06em",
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
      size: "38px",
      lineHeight: "1.35",
      family: "displayArabic",
      letterSpacing: "0em",
    },
    "h2-ar": {
      weight: 600,
      size: "30px",
      lineHeight: "1.4",
      family: "displayArabic",
      letterSpacing: "0em",
    },
    "h3-ar": {
      weight: 600,
      size: "21px",
      lineHeight: "1.5",
      family: "displayArabic",
      letterSpacing: "0em",
    },
    // The Arabic twins of h4 to h6 are one pixel and 0.2 of line height above their Latin style (decision 9).
    "h4-ar": {
      weight: 600,
      size: "19px",
      lineHeight: "1.6",
      family: "displayArabic",
      letterSpacing: "0em",
    },
    "h5-ar": {
      weight: 600,
      size: "17px",
      lineHeight: "1.7",
      family: "displayArabic",
      letterSpacing: "0em",
    },
    "h6-ar": {
      weight: 600,
      size: "15px",
      lineHeight: "1.7",
      family: "displayArabic",
      letterSpacing: "0em",
    },
    "body-ar": {
      weight: 400,
      size: "17px",
      lineHeight: "1.8",
      family: "arabic",
      letterSpacing: "0em",
    },
    "small-ar": {
      weight: 400,
      size: "15px",
      lineHeight: "1.7",
      family: "arabic",
      letterSpacing: "0em",
    },
    "caption-ar": {
      weight: 500,
      size: "13px",
      lineHeight: "1.6",
      family: "arabic",
      letterSpacing: "0em",
    },
  },
  // Tailwind v4's own scale, so the utilities every component draws (`text-sm`, `font-medium`, `tracking-tight`) read
  // the theme; `3xs`, `2xs` and `code` are the small steps charts, badges and code frames used to hard-code.
  typeScale: {
    ...SHARED.typeScale,
    sizes: {
      ...SHARED.typeScale.sizes,
      // A KPI or stat value: Stackra's 30px figure, set tight.
      metric: { size: "1.875rem", lineHeight: "1.2", weight: 600, tracking: "-0.02em" },
    },
  },
  // HeroUI's desktop ladder (32, 36, 40) on Tailwind's unit, so density moves the controls with the padding.
  layout: {
    spacing: "0.25rem",
    controlHeight: {
      sm: "calc(var(--spacing) * 8)",
      md: "calc(var(--spacing) * 9)",
      lg: "calc(var(--spacing) * 10)",
    },
    ...SHARED.layoutFrame,
    opacity: { disabled: "0.5", dimmed: "0.5", muted: "0.6", subtle: "0.4" },
    sizes: {
      "table-header": "calc(var(--spacing) * 9)",
      "app-header": "calc(var(--spacing) * 14)",
      ...SHARED.panelSizes,
    },
    zIndex: SHARED.zIndex,
    regions: {
      sidebar: "surface",
      "sidebar-foreground": "surface-foreground",
      ...SHARED.levelRegions,
      selection: "accent-soft",
      "selection-foreground": "accent-soft-foreground",
      "chart-single": "accent",
    },
  },
  locale: { mirrorIcons: true, digits: "latn" },
  spacing: SHARED.spacing,
  radius: SHARED.radius,
  shadows: {
    surface: {
      light:
        "0px 0px 0px 1px oklch(0.158 0.005 248 / 0.06), 0px 1px 2px 0px oklch(0.158 0.005 248 / 0.06)",
      dark: "0px 0px 0px 1px oklch(0.27 0.007 250), 0px 1px 0px 0px oklch(1 0 0 / 0.02) inset",
    },
    overlay: {
      light:
        "0px 0px 0px 1px oklch(0.158 0.005 248 / 0.08), 0px 8px 24px -4px oklch(0.158 0.005 248 / 0.14)",
      dark: "0px 0px 0px 1px oklch(0.35 0.008 250), 0px 16px 32px -8px oklch(0 0 0 / 0.55)",
    },
    field: {
      light: "0px 1px 0px 0px oklch(0.158 0.005 248 / 0.04)",
      dark: "0px 1px 0px 0px oklch(0 0 0 / 0.2)",
    },
    // The lift the segment thumb and the small floating marks drew with Tailwind's `shadow-sm`, now a token.
    raised: {
      light: "0px 1px 3px 0px oklch(0 0 0 / 0.1), 0px 1px 2px -1px oklch(0 0 0 / 0.1)",
      dark: "0px 1px 3px 0px oklch(0 0 0 / 0.4), 0px 1px 2px -1px oklch(0 0 0 / 0.4)",
    },
    pressed: {
      light: "inset 0px 1px 2px 0px oklch(0 0 0 / 0.1)",
      dark: "inset 0px 1px 2px 0px oklch(0 0 0 / 0.3)",
    },
    // Glass chrome (ADR 0320 as amended 2026-10-31): in dark, depth comes from the rim and the surface ladder.
    floating: {
      light:
        "0px 8px 24px -6px oklch(0.158 0.005 248 / 0.14), 0px 2px 6px -2px oklch(0.158 0.005 248 / 0.08)",
      dark: "0px 10px 30px -8px oklch(0 0 0 / 0.55)",
    },
  },
  motion: {
    // One leg of a shake or a morph.
    tick: { duration: "50ms", easing: "linear" },
    // A colour or background change.
    instant: { duration: "100ms", easing: "ease-out" },
    fast: { duration: "150ms", easing: "ease-out" },
    // A small move: a rail opening, a chevron turning, a dot growing.
    moderate: { duration: "200ms", easing: "ease-out" },
    base: { duration: "250ms", easing: "ease-in-out" },
    // A panel or a larger surface moving.
    slow: { duration: "300ms", easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    // A selection indicator sliding between items (tabs, segments, the active nav pill).
    indicator: { duration: "250ms", easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
    ...SHARED.motionCues,
    // An entrance (Reveal, a chart drawing in): quick to start, long to settle.
    reveal: { duration: "400ms", easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    // The delay between items revealed in a row; only its duration is read.
    stagger: { duration: "40ms", easing: "linear" },
    // ADR 0501's duration scale is instant, fast, base, slow, slower; the other steps are named roles beside it.
    slower: { duration: "450ms", easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
    // An overlay (drawer, sheet, modal) arriving and leaving, on the fluid curve HeroUI measures at 250ms and 200ms.
    "overlay-in": { duration: "250ms", easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
    "overlay-out": { duration: "200ms", easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
    // A toast rising from its edge and leaving (HeroUI: 350ms in, 300ms kept mounted out).
    "toast-in": { duration: "350ms", easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
    "toast-out": { duration: "300ms", easing: "cubic-bezier(0.4, 0, 1, 1)" },
    // ADR 0507: one sweep of the assistant's working shimmer round its glow border; a loop, so linear to join seamlessly.
    "assistant-shimmer": { duration: "1600ms", easing: "linear" },
  },
  // ADR 0501, the motion family: the springs keep the feel the segment thumb (snappy) and the tab indicator (bouncy)
  // already played.
  animation: {
    easings: {
      standard: "cubic-bezier(0.2, 0, 0, 1)",
      emphasized: "cubic-bezier(0.32, 0.72, 0, 1)",
      enter: "cubic-bezier(0.22, 1, 0.36, 1)",
      exit: "cubic-bezier(0.4, 0, 1, 1)",
    },
    springs: {
      gentle: { stiffness: 120, damping: 20, mass: 1 },
      snappy: { stiffness: 260, damping: 22, mass: 0.8 },
      bouncy: { stiffness: 220, damping: 16, mass: 1 },
      // Measured in the HeroUI Pro study (2026-10-31): a pointer-following tilt, a return to rest flat at about 550ms
      // with no overshoot, a heavy card turn with a small rebound, and a morphing control (FAB, morph button).
      follow: { stiffness: 180, damping: 28, mass: 1 },
      settle: { stiffness: 120, damping: 22, mass: 1 },
      flip: { stiffness: 60, damping: 12, mass: 1.2 },
      morph: { stiffness: 300, damping: 25, mass: 0.8 },
      // ADR 0320 as amended 2026-10-31: Apple's default (damping 1.0, response 0.35s) for popovers, menus, toasts and tab
      // content, and its drawer spring (0.85, 0.3s) for sheets; stiffness (2π/response)², damping 2ζ√k at mass 1.
      default: { stiffness: 322, damping: 36, mass: 1 },
      sheet: { stiffness: 439, damping: 35.6, mass: 1 },
    },
    pressScale: 0.97,
    enterDistance: "8px",
  },
  haptics: SHARED.haptics,
  // ADR 0501, accessibility modes. More contrast darkens the quiet text and every edge to 4.5:1 or more; the safe
  // chart palette is Okabe and Ito's hues (darkened in light to 3:1 on the surface), told apart under every common colour-vision deficiency.
  accessibility: accessibilityModes(FOREGROUND),
  // ADR 0320's materials, as they are (BASE_MATERIALS and MATERIAL_LEVELS carry their reasons).
  materials: SHARED.materials,
  // The 24px-grid stroke by the weight of the text beside the icon.
  iconStroke: SHARED.iconStroke,
});
