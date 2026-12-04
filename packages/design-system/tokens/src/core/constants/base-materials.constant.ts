/**
 * Stackra file contract:
 * Purpose: `BASE_MATERIALS`, ADR 0320's materials as the stackra theme sets them: the levels (`MATERIAL_LEVELS`), the
 *          edge and highlight shares, and the solid studio family, so product UI stays opaque until it opts in (ADR
 *          0320 decision 1 as amended). The Strata theme spreads it and draws the levels flat.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0320 (as amended 2026-10-31); ADR 0537 (the plan's "material rim and specular 0").
 */
import type { ThemeMaterials } from "#contracts/types/theme-materials.type";
import { MATERIAL_LEVELS } from "#core/constants/material-levels.constant";

/** The levels, the two shares and the family with its default mode. */
export const BASE_MATERIALS: ThemeMaterials = {
  levels: MATERIAL_LEVELS,
  edge: { light: 0.1, dark: 0.12 },
  highlight: { light: 0.7, dark: 0.09 },
  // Product UI stays opaque until it opts in (ADR 0320 decision 1 as amended): the dashboard family, solid.
  family: "studio",
  defaultMode: "solid",
};
