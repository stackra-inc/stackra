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
import { PALETTE_MARK_CONTRAST_PAIRS } from "#core/constants/palette-mark-contrast-pairs.constant";
import { SOLID_LABEL_CONTRAST_PAIRS } from "#core/constants/solid-label-contrast-pairs.constant";
import { edgePair } from "#core/functions/edge-pair.function";
import { textPair } from "#core/functions/text-pair.function";

/** The pairs the Strata theme holds in both schemes. */
export const STRATA_CONTRAST_PAIRS: readonly ContrastPair[] = Object.freeze([
  // Text on the five grounds: the page and each surface level (ADR 0537 decision 3).
  textPair("foreground", "background"),
  textPair("foreground", "surface"),
  textPair("foreground", "surface-secondary"),
  textPair("foreground", "surface-tertiary"),
  textPair("foreground", "overlay"),
  textPair("surface-foreground", "surface"),
  textPair("surface-secondary-foreground", "surface-secondary"),
  textPair("surface-tertiary-foreground", "surface-tertiary"),
  textPair("overlay-foreground", "overlay"),
  textPair("muted", "background"),
  textPair("muted", "surface"),
  textPair("muted", "surface-secondary"),
  textPair("muted", "surface-tertiary"),
  textPair("muted", "overlay"),
  textPair("muted", "default"),
  textPair("muted", "accent-soft"),
  textPair("label-foreground", "background"),
  textPair("label-foreground", "surface"),
  textPair("label-foreground", "surface-secondary"),
  textPair("label-foreground", "surface-tertiary"),
  textPair("label-foreground", "overlay"),
  textPair("link", "background"),
  textPair("link", "surface"),
  textPair("link", "surface-secondary"),
  textPair("link", "surface-tertiary"),
  textPair("link", "overlay"),
  // Status colours as text hold 4.5:1; warning on surface-tertiary in light is 4.43:1, so it is a mark there (below).
  textPair("danger", "background"),
  textPair("danger", "surface"),
  textPair("danger", "surface-secondary"),
  textPair("danger", "surface-tertiary"),
  textPair("danger", "overlay"),
  textPair("success", "background"),
  textPair("success", "surface"),
  textPair("success", "surface-secondary"),
  textPair("success", "surface-tertiary"),
  textPair("success", "overlay"),
  textPair("warning", "background"),
  textPair("warning", "surface"),
  textPair("warning", "surface-secondary"),
  textPair("warning", "overlay"),
  textPair("accent", "background"),
  textPair("accent", "surface"),
  textPair("accent-soft-foreground", "accent-soft"),
  textPair("accent-soft-foreground", "background"),
  textPair("accent-soft-foreground", "surface"),
  textPair("default-foreground", "default"),
  // Fields: the dark field background is transparent, so its text is measured over each ground it sits on.
  textPair("field-foreground", "field-background"),
  textPair("field-placeholder", "field-background"),
  textPair("field-placeholder", "background"),
  textPair("field-placeholder", "surface"),
  textPair("field-placeholder", "surface-secondary"),
  textPair("field-placeholder", "surface-tertiary"),
  textPair("field-placeholder", "overlay"),
  textPair("segment-foreground", "segment"),
  // Labels on the solid colours: the main action and the steel accent's steps, the status fills, the signal and the banners.
  textPair("action-foreground", "action"),
  textPair("action-foreground", "action-hover"),
  textPair("action-foreground", "action-pressed"),
  textPair("accent-foreground", "accent"),
  textPair("accent-foreground", "accent-hover"),
  textPair("accent-foreground", "accent-pressed"),
  ...SOLID_LABEL_CONTRAST_PAIRS,
  // The champagne core (ADR 0520): its label on every fill step, `core-strong` as small text, `core` as large text and art.
  textPair("core-foreground", "core-strong"),
  textPair("core-foreground", "core-hover"),
  textPair("core-foreground", "core-pressed"),
  textPair("core-strong", "background"),
  textPair("core-strong", "surface"),
  textPair("core-strong", "surface-secondary"),
  textPair("core-strong", "surface-tertiary"),
  textPair("core-strong", "overlay"),
  textPair("core-strong", "core-soft"),
  edgePair("core", "background"),
  edgePair("core", "surface"),
  // Marks and edges hold 3:1 (WCAG 1.4.11): the field edge and the focus ring over every ground, the main action's fill, the status marks.
  edgePair("field-border", "field-background"),
  edgePair("field-border", "background"),
  edgePair("field-border", "surface"),
  edgePair("field-border", "surface-secondary"),
  edgePair("field-border", "surface-tertiary"),
  edgePair("field-border", "overlay"),
  edgePair("focus", "background"),
  edgePair("focus", "surface"),
  edgePair("focus", "surface-secondary"),
  edgePair("focus", "surface-tertiary"),
  edgePair("focus", "overlay"),
  edgePair("focus", "accent-soft"),
  edgePair("action", "background"),
  edgePair("action", "surface"),
  edgePair("warning", "surface-tertiary"),
  // The strong amber, the tile ink and the chart set against the surface (ADR 0340 decision 9).
  ...PALETTE_MARK_CONTRAST_PAIRS,
]);
