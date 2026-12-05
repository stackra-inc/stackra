/**
 * Stackra file contract:
 * Purpose: `ICON_STROKE`, the icon stroke width on the 24px grid by the weight of the text beside the icon, rendered as
 *          `--icon-stroke-<weight>`. Both themes use this one value.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0501 (tokens v2).
 */
import type { Theme } from "#contracts/types/theme.type";

/** Text weight to stroke width. */
export const ICON_STROKE: NonNullable<Theme["iconStroke"]> = {
  "400": 1.5,
  "500": 1.75,
  "600": 2,
  "700": 2,
};
