/**
 * Stackra file contract:
 * Purpose: `accessibilityModes(focus)`, ADR 0501's accessibility modes for a theme: more contrast darkens the quiet
 *          text and every edge to 4.5:1 or more (`CONTRAST_MODE_COLOURS`) and draws the focus ring in `focus`, the
 *          theme's own text colour; the text scales; and the safe chart palette (`CHART_SAFE_COLOURS`). The stackra and
 *          Strata themes differ only in that focus colour.
 * Boundary: pure; returns a new object each call.
 * Runtime: isomorphic
 * Governing contract: ADR 0501 (accessibility modes); ADR 0537 (the modes stay; the focus is Strata's text).
 */
import type { ColorToken } from "#contracts/types/color-token.type";
import type { ThemeAccessibility } from "#contracts/types/theme-accessibility.type";
import { CHART_SAFE_COLOURS } from "#core/constants/chart-safe-colours.constant";
import { CONTRAST_MODE_COLOURS } from "#core/constants/contrast-mode-colours.constant";

/**
 * The accessibility block of a theme whose text colour is `focus`.
 *
 * @param focus - the colour of the focus ring in more contrast (the theme's foreground).
 * @example
 * accessibilityModes(FOREGROUND).textScales.large; // 1.125
 */
export function accessibilityModes(focus: ColorToken): ThemeAccessibility {
  return {
    contrast: { ...CONTRAST_MODE_COLOURS, focus },
    textScales: { large: 1.125, larger: 1.25, largest: 1.5 },
    chartSafe: CHART_SAFE_COLOURS,
  };
}
