/**
 * Stackra file contract:
 * Purpose: the Strata theme's own contrast pairs (ADR 0537 decision 3): every text and ground the theme draws, over the
 *          page and its four surface levels (`background`, `surface`, `surface-secondary`, `surface-tertiary` and
 *          `overlay`) in both schemes, the labels on the main action and the other solid fills, the champagne core
 *          that stays at ADR 0520's values, and the marks and edges that hold 3:1.
 *          `checkTheme(STRATA_THEME, STRATA_CONTRAST_PAIRS)` finds nothing, and the theme's test names the pair when it
 *          does.
 * Boundary: data only. The dark field background is transparent, so a field's text and edge are measured over each
 *          ground the field can sit on, not over the page alone (a pair's background is composited over the theme's
 *          `background`). A policy adds its own pairs on top; `DEFAULT_CONTRAST_PAIRS` measures any theme and
 *          `STACKRA_CONTRAST_PAIRS` the stackra theme.
 * Runtime: isomorphic
 * Governing contract: ADR 0537 (decisions 2 and 3); ADR 0340 (decisions 4 and 9); ADR 0520 (the champagne core); WCAG
 *          2.2 (1.4.3 text, 1.4.11 non-text).
 */
import type { ContrastPair } from "#contracts/types/contrast-pair.type";

const text = (fg: string, bg: string): ContrastPair => ({ fg, bg, min: 4.5 });
const edge = (fg: string, bg: string): ContrastPair => ({ fg, bg, min: 3 });

/** The pairs the Strata theme holds in both schemes. */
export const STRATA_CONTRAST_PAIRS: readonly ContrastPair[] = Object.freeze([
  // Text on the five grounds: the page and each surface level (ADR 0537 decision 3).
  text("foreground", "background"),
  text("foreground", "surface"),
  text("foreground", "surface-secondary"),
  text("foreground", "surface-tertiary"),
  text("foreground", "overlay"),
  text("surface-foreground", "surface"),
  text("surface-secondary-foreground", "surface-secondary"),
  text("surface-tertiary-foreground", "surface-tertiary"),
  text("overlay-foreground", "overlay"),
  text("muted", "background"),
  text("muted", "surface"),
  text("muted", "surface-secondary"),
  text("muted", "surface-tertiary"),
  text("muted", "overlay"),
  text("muted", "default"),
  text("muted", "accent-soft"),
  text("label-foreground", "background"),
  text("label-foreground", "surface"),
  text("label-foreground", "surface-secondary"),
  text("label-foreground", "surface-tertiary"),
  text("label-foreground", "overlay"),
  text("link", "background"),
  text("link", "surface"),
  text("link", "surface-secondary"),
  text("link", "surface-tertiary"),
  text("link", "overlay"),
  // Status colours as text hold 4.5:1; warning on surface-tertiary in light is 4.43:1, so it is a mark there (below).
  text("danger", "background"),
  text("danger", "surface"),
  text("danger", "surface-secondary"),
  text("danger", "surface-tertiary"),
  text("danger", "overlay"),
  text("success", "background"),
  text("success", "surface"),
  text("success", "surface-secondary"),
  text("success", "surface-tertiary"),
  text("success", "overlay"),
  text("warning", "background"),
  text("warning", "surface"),
  text("warning", "surface-secondary"),
  text("warning", "overlay"),
  text("accent", "background"),
  text("accent", "surface"),
  text("accent-soft-foreground", "accent-soft"),
  text("accent-soft-foreground", "background"),
  text("accent-soft-foreground", "surface"),
  text("default-foreground", "default"),
  // Fields: the dark field background is transparent, so its text is measured over each ground it sits on.
  text("field-foreground", "field-background"),
  text("field-placeholder", "field-background"),
  text("field-placeholder", "background"),
  text("field-placeholder", "surface"),
  text("field-placeholder", "surface-secondary"),
  text("field-placeholder", "surface-tertiary"),
  text("field-placeholder", "overlay"),
  text("segment-foreground", "segment"),
  // Labels on the solid colours: the main action and the steel accent's steps, the status fills, the signal and the banners.
  text("action-foreground", "action"),
  text("action-foreground", "action-hover"),
  text("action-foreground", "action-pressed"),
  text("accent-foreground", "accent"),
  text("accent-foreground", "accent-hover"),
  text("accent-foreground", "accent-pressed"),
  text("success-foreground", "success"),
  text("warning-foreground", "warning"),
  text("danger-foreground", "danger"),
  text("signal-foreground", "signal"),
  text("banner-sandbox-foreground", "banner-sandbox"),
  text("banner-staging-foreground", "banner-staging"),
  text("banner-acting-as-foreground", "banner-acting-as"),
  // The champagne core (ADR 0520): its label on every fill step, `core-strong` as small text, `core` as large text and art.
  text("core-foreground", "core-strong"),
  text("core-foreground", "core-hover"),
  text("core-foreground", "core-pressed"),
  text("core-strong", "background"),
  text("core-strong", "surface"),
  text("core-strong", "surface-secondary"),
  text("core-strong", "surface-tertiary"),
  text("core-strong", "overlay"),
  text("core-strong", "core-soft"),
  edge("core", "background"),
  edge("core", "surface"),
  // Marks and edges hold 3:1 (WCAG 1.4.11): the field edge and the focus ring over every ground, the main action's fill, the status marks.
  edge("field-border", "field-background"),
  edge("field-border", "background"),
  edge("field-border", "surface"),
  edge("field-border", "surface-secondary"),
  edge("field-border", "surface-tertiary"),
  edge("field-border", "overlay"),
  edge("focus", "background"),
  edge("focus", "surface"),
  edge("focus", "surface-secondary"),
  edge("focus", "surface-tertiary"),
  edge("focus", "overlay"),
  edge("focus", "accent-soft"),
  edge("action", "background"),
  edge("action", "surface"),
  edge("warning", "surface-tertiary"),
  edge("amber-strong", "background"),
  edge("amber-strong", "surface"),
  edge("stk-ink", "background"),
  edge("stk-ink", "surface"),
  edge("stk-ink", "stk-tile"),
  // The chart set against the surface (ADR 0340 decision 9).
  edge("chart-1", "surface"),
  edge("chart-2", "surface"),
  edge("chart-3", "surface"),
  edge("chart-4", "surface"),
  edge("chart-5", "surface"),
]);
