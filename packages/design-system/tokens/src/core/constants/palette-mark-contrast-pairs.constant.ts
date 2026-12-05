/**
 * Stackra file contract:
 * Purpose: `PALETTE_MARK_CONTRAST_PAIRS`, the palette marks both the stackra and Strata themes hold at 3:1 (WCAG
 *          1.4.11) on the page and the surface: the strong amber (ADR 0340 decision 8), the tile ink on its tile,
 *          and the categorical chart set (ADR 0340 decision 9). Each theme's own pair list spreads it at its end.
 * Boundary: data only; the colours are `PALETTE_ROLE_COLOURS` and `BRAND_PALETTE_COLOURS`, which both themes use
 *           unchanged.
 * Runtime: isomorphic
 * Governing contract: ADR 0340 (decisions 4, 8 and 9); ADR 0537 (decision 3); WCAG 2.2 (1.4.11 non-text).
 */
import type { ContrastPair } from "#contracts/types/contrast-pair.type";
import { edgePair } from "#core/functions/edge-pair.function";

/** The strong amber and the tile ink as marks, then the chart set against the surface. */
export const PALETTE_MARK_CONTRAST_PAIRS: readonly ContrastPair[] = Object.freeze([
  edgePair("amber-strong", "background"),
  edgePair("amber-strong", "surface"),
  edgePair("stk-ink", "background"),
  edgePair("stk-ink", "surface"),
  edgePair("stk-ink", "stk-tile"),
  // The chart set against the surface (ADR 0340 decision 9).
  edgePair("chart-1", "surface"),
  edgePair("chart-2", "surface"),
  edgePair("chart-3", "surface"),
  edgePair("chart-4", "surface"),
  edgePair("chart-5", "surface"),
]);
