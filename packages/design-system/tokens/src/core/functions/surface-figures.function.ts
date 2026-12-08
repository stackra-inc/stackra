/**
 * Stackra file contract:
 * Purpose: `surfaceFigures`, the measured steps of a theme's surface ladder in one scheme (STA-3748): the ground to a
 *          surface, the edge on a surface and on the ground, the hairline on a surface, and each row tint on a surface.
 *          They are decorative (the edge carries the separation, never colour alone), so they have no WCAG minimum; a
 *          test pins each theme's figures so a palette change that moves one is seen and argued, not drifted into.
 * Boundary: pure; a figure a colour of which is missing is `undefined`.
 * Runtime: isomorphic
 * Governing contract: ADR 0340 (decision 4: check what is painted); STA-3748 (the surface ladder's measured steps).
 */
import type { Theme } from "#contracts/types/theme.type";
import { SURFACE_LADDER } from "#core/constants/surface-ladder.constant";
import { stackedRatio } from "#core/functions/stacked-ratio.function";

/**
 * The ladder's decorative steps of `theme` in `mode`, as contrast ratios.
 *
 * @param theme - the theme to measure
 * @param mode - the colour scheme
 * @returns each step by name; `undefined` where a colour is missing
 * @example
 * surfaceFigures(STACKRA_THEME, "light").edgeOnSurface; // about 1.41
 */
export function surfaceFigures(
  theme: Theme,
  mode: "light" | "dark",
): Readonly<
  Record<
    | "groundToSurface"
    | "edgeOnSurface"
    | "edgeOnGround"
    | "hairlineOnSurface"
    | "rowHoverOnSurface"
    | "rowSelectedOnSurface"
    | "rowPressedOnSurface",
    number | undefined
  >
> {
  const ladder = theme.surfaces ?? SURFACE_LADDER;
  const surface = ["surface", ladder.ground];
  return {
    groundToSurface: stackedRatio(theme, "surface", [ladder.ground], mode),
    edgeOnSurface: stackedRatio(theme, ladder.edge, surface, mode),
    edgeOnGround: stackedRatio(theme, ladder.edge, [ladder.ground], mode),
    hairlineOnSurface: stackedRatio(theme, ladder.hairline, surface, mode),
    rowHoverOnSurface: stackedRatio(theme, ladder.rowHover, surface, mode),
    rowSelectedOnSurface: stackedRatio(theme, ladder.rowSelected, surface, mode),
    rowPressedOnSurface: stackedRatio(theme, ladder.rowPressed, surface, mode),
  };
}
