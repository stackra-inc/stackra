/**
 * Stackra file contract:
 * Purpose: `CHART_SAFE_COLOURS`, the safe chart palette of ADR 0501's accessibility modes: Okabe and Ito's hues
 *          (darkened in light to 3:1 on the surface), told apart under every common colour-vision deficiency. Both
 *          the stackra and Strata themes use this one list.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0501 (accessibility modes); ADR 0340 (decision 9: 3:1 against the surface).
 */
import type { ThemeAccessibility } from "#contracts/types/theme-accessibility.type";
import { oklchColour } from "#core/functions/oklch-colour.function";

/** Blue, orange, green, pink and vermilion, in the order the charts take them. */
export const CHART_SAFE_COLOURS: ThemeAccessibility["chartSafe"] = [
  oklchColour("oklch(0.532 0.131 244)", "oklch(0.735 0.117 236.2)"),
  oklchColour("oklch(0.6 0.13 70)", "oklch(0.753 0.158 76.8)"),
  oklchColour("oklch(0.55 0.115 165.5)", "oklch(0.62 0.13 165.5)"),
  oklchColour("oklch(0.56 0.13 346.3)", "oklch(0.679 0.118 346.3)"),
  oklchColour("oklch(0.58 0.17 45)", "oklch(0.902 0.172 105)"),
];
