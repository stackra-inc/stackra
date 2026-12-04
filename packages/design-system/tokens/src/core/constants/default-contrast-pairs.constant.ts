/**
 * Stackra file contract:
 * Purpose: the contrast pairs every theme check measures (ADR 0340 decision 4): HeroUI's role pairs as the components
 *          paint them, in both schemes. Text holds 4.5:1 on each surface, on each solid role and its hover, and on each
 *          soft fill HeroUI derives; the focus ring and the field edge hold 3:1 (WCAG 1.4.11).
 * Boundary: roles and HeroUI's derived names only, so any theme can be measured; a theme's palette pairs (its own
 *           accent steps, marks and signals) belong to that theme's tests, and a policy adds its own pairs.
 * Runtime: isomorphic
 * Governing contract: ADR 0340 (decisions 3 and 4); WCAG 2.2 (1.4.3, 1.4.11).
 */
import type { ContrastPair } from "#contracts/types/contrast-pair.type";
import { edgePair } from "#core/functions/edge-pair.function";
import { textPair } from "#core/functions/text-pair.function";

/** The pairs `checkTheme` measures when it is given none. */
export const DEFAULT_CONTRAST_PAIRS: readonly ContrastPair[] = Object.freeze([
  textPair("foreground", "background"),
  textPair("muted", "background"),
  textPair("link", "background"),
  textPair("surface-foreground", "surface"),
  textPair("surface-foreground", "surface-hover"),
  textPair("muted", "surface"),
  textPair("surface-secondary-foreground", "surface-secondary"),
  textPair("surface-tertiary-foreground", "surface-tertiary"),
  textPair("overlay-foreground", "overlay"),
  textPair("default-foreground", "default"),
  textPair("default-foreground", "default-hover"),
  textPair("accent-foreground", "accent"),
  textPair("accent-foreground", "accent-hover"),
  textPair("accent-soft-foreground", "accent-soft"),
  textPair("success-foreground", "success"),
  textPair("success-foreground", "success-hover"),
  textPair("success-soft-foreground", "success-soft"),
  textPair("warning-foreground", "warning"),
  textPair("warning-foreground", "warning-hover"),
  textPair("warning-soft-foreground", "warning-soft"),
  textPair("danger-foreground", "danger"),
  textPair("danger-foreground", "danger-hover"),
  textPair("danger-soft-foreground", "danger-soft"),
  textPair("field-foreground", "field-background"),
  textPair("field-foreground", "field-hover"),
  textPair("field-placeholder", "field-background"),
  textPair("segment-foreground", "segment"),
  edgePair("focus", "background"),
  edgePair("field-border", "field-background"),
]);
