/**
 * Stackra file contract:
 * Purpose: `CONTRAST_MODE_COLOURS`, the "more contrast" mode of ADR 0501 as both themes set it: the quiet text, the
 *          placeholder and every edge darkened (light) or lightened (dark) to 4.5:1 or more. Each theme adds its own
 *          `focus` (its text colour) after them.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0501 (accessibility modes); ADR 0537 (the accessibility modes stay).
 */
import type { ThemeAccessibility } from "#contracts/types/theme-accessibility.type";
import { oklchColour } from "#core/functions/oklch-colour.function";

/** The darker quiet text in light and the lighter one in dark. */
const STRONG_TEXT = oklchColour("oklch(0.36 0.01 250)", "oklch(0.86 0.006 250)");
/** The strong edge. */
const STRONG_EDGE = oklchColour("oklch(0.3 0.008 250)", "oklch(0.86 0.006 250)");

/** The roles the mode replaces, without `focus`. */
export const CONTRAST_MODE_COLOURS: ThemeAccessibility["contrast"] = {
  muted: STRONG_TEXT,
  "field-placeholder": STRONG_TEXT,
  "field-border": STRONG_EDGE,
  border: STRONG_EDGE,
  separator: oklchColour("oklch(0.45 0.008 250)", "oklch(0.7 0.008 250)"),
};
