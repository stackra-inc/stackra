/**
 * Stackra file contract:
 * Purpose: `SOLID_LABEL_CONTRAST_PAIRS`, the labels on the solid fills both the stackra and Strata themes keep at one
 *          value: the success, warning and danger fills, the signal, and the environment banners of ADR 0340
 *          decision 9. Each theme's own pair list spreads it in place.
 * Boundary: data only; the colours are `THEME_STATUS_COLOURS` and `PALETTE_ROLE_COLOURS`, which both themes use
 *           unchanged.
 * Runtime: isomorphic
 * Governing contract: ADR 0340 (decisions 4 and 9); ADR 0537 (decision 3); WCAG 2.2 (1.4.3 text).
 */
import type { ContrastPair } from "#contracts/types/contrast-pair.type";
import { textPair } from "#core/functions/text-pair.function";

/** Each solid fill's label at 4.5:1 or more, then the environment banners' labels (decision 9). */
export const SOLID_LABEL_CONTRAST_PAIRS: readonly ContrastPair[] = Object.freeze([
  textPair("success-foreground", "success"),
  textPair("warning-foreground", "warning"),
  textPair("danger-foreground", "danger"),
  textPair("signal-foreground", "signal"),
  // The environment banners (ADR 0340 decision 9).
  textPair("banner-sandbox-foreground", "banner-sandbox"),
  textPair("banner-staging-foreground", "banner-staging"),
  textPair("banner-acting-as-foreground", "banner-acting-as"),
]);
