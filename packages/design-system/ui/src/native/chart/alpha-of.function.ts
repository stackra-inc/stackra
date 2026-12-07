/**
 * Stackra file contract:
 * Purpose: `alphaOf`: a theme colour at an alpha, as a CSS rgba string, for the chart grid and cursor.
 * Boundary: a pure function over `colorChannelsOf` (Skia's colour parser, or a CSS one where the optional Skia peer
 *           is absent, STA-3589); not exported from the package.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-1371.
 */

import { colorChannelsOf } from "#native/skia/color-channels-of.function";

/** `color` at `alpha` as a CSS rgba string. */
export function alphaOf(color: string, alpha: number): string {
  const [red, green, blue] = colorChannelsOf(color);
  return `rgba(${Math.round(red * 255)}, ${Math.round(green * 255)}, ${Math.round(blue * 255)}, ${alpha})`;
}
