/**
 * Stackra file contract:
 * Purpose: the stackra theme's own contrast pairs (ADR 0340 decision 8): every WCAG minimum of the approved brand
 *          kit's contrast report, moved into code when the kit's reports left the package, with the palette pairs the
 *          defaults leave out (the accent steps, the champagne core of ADR 0520, the signal, the tile ink, the strong
 *          amber), the segment pair the kit predates, and decision 9's banner and chart pairs.
 *          `checkTheme(STACKRA_THEME, STACKRA_CONTRAST_PAIRS)` finds nothing, and the foundations page shows each
 *          role's pair from here.
 * Boundary: data only; names the stackra theme's palette, so it measures that theme and its layers, not any theme
 *           (`DEFAULT_CONTRAST_PAIRS` does that). A policy adds its own pairs on top.
 * Runtime: isomorphic
 * Governing contract: ADR 0340 (decisions 4, 8 and 9); WCAG 2.2 (1.4.3 text, 1.4.11 non-text).
 */
import type { ContrastPair } from "#contracts/types/contrast-pair.type";
import { PALETTE_MARK_CONTRAST_PAIRS } from "#core/constants/palette-mark-contrast-pairs.constant";
import { SOLID_LABEL_CONTRAST_PAIRS } from "#core/constants/solid-label-contrast-pairs.constant";
import { edgePair } from "#core/functions/edge-pair.function";
import { textPair } from "#core/functions/text-pair.function";

/** The pairs the stackra theme holds in both schemes. */
export const STACKRA_CONTRAST_PAIRS: readonly ContrastPair[] = Object.freeze([
  // Text on the page and its surfaces.
  textPair("foreground", "background"),
  textPair("muted", "background"),
  textPair("link", "background"),
  textPair("accent", "background"),
  textPair("success", "background"),
  textPair("warning", "background"),
  textPair("danger", "background"),
  textPair("surface-foreground", "surface"),
  textPair("muted", "surface"),
  textPair("link", "surface"),
  textPair("accent", "surface"),
  textPair("success", "surface"),
  textPair("warning", "surface"),
  textPair("danger", "surface"),
  textPair("surface-secondary-foreground", "surface-secondary"),
  textPair("muted", "surface-secondary"),
  textPair("link", "surface-secondary"),
  textPair("success", "surface-secondary"),
  textPair("warning", "surface-secondary"),
  textPair("danger", "surface-secondary"),
  textPair("surface-tertiary-foreground", "surface-tertiary"),
  textPair("muted", "surface-tertiary"),
  textPair("overlay-foreground", "overlay"),
  textPair("link", "overlay"),
  textPair("default-foreground", "default"),
  textPair("muted", "default"),
  textPair("field-foreground", "field-background"),
  textPair("field-placeholder", "field-background"),
  textPair("segment-foreground", "segment"),
  // Labels on the solid colours and the accent's steps.
  textPair("accent-foreground", "accent"),
  textPair("accent-foreground", "accent-hover"),
  textPair("accent-foreground", "accent-pressed"),
  textPair("accent-soft-foreground", "accent-soft"),
  textPair("link", "accent-soft"),
  // The accent as text (a link's or a caption's accent tone) is its soft label, which a light accent keeps legible.
  textPair("accent-soft-foreground", "background"),
  textPair("accent-soft-foreground", "surface"),
  textPair("muted", "accent-soft"),
  // The champagne core (ADR 0520, brand rules §39): its label on every fill step, `core-strong` as small text.
  textPair("core-foreground", "core-strong"),
  textPair("core-foreground", "core-hover"),
  textPair("core-foreground", "core-pressed"),
  textPair("core-strong", "background"),
  textPair("core-strong", "surface"),
  textPair("core-strong", "core-soft"),
  // `core` is large display text and art only, so it holds WCAG's large-text minimum of 3:1.
  edgePair("core", "background"),
  edgePair("core", "surface"),
  // The labels on the status fills and the signal, then the environment banners' labels (decision 9).
  ...SOLID_LABEL_CONTRAST_PAIRS,
  // Focus rings, field edges and marks.
  edgePair("focus", "background"),
  edgePair("focus", "surface"),
  edgePair("focus", "surface-secondary"),
  edgePair("focus", "accent-soft"),
  edgePair("field-border", "background"),
  edgePair("field-border", "surface"),
  edgePair("field-border", "field-background"),
  // The strong amber, the tile ink and the chart set against the surface (decision 9).
  ...PALETTE_MARK_CONTRAST_PAIRS,
]);
