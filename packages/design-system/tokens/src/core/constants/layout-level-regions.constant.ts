/**
 * Stackra file contract:
 * Purpose: `LAYOUT_LEVEL_REGIONS`, the derived regions both themes map to the same colour roles: the tray and its
 *          body, the scrim, and the five surface levels. Each theme spreads it in `layout.regions` between its own
 *          sidebar pair and its own selection pair, where they always stood.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0537 (decisions 2 and 5: only the sidebar and the
 *                     selection move).
 */
import type { ThemeLayout } from "#contracts/types/theme-layout.type";

/** Region name to the colour role it reads. */
export const LAYOUT_LEVEL_REGIONS: ThemeLayout["regions"] = {
  tray: "surface-secondary",
  "tray-body": "surface",
  scrim: "backdrop",
  "level-0": "background",
  "level-1": "surface",
  "level-2": "surface-secondary",
  "level-3": "surface-tertiary",
  "level-4": "overlay",
};
