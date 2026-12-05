/**
 * Stackra file contract:
 * Purpose: `LAYOUT_PANEL_SIZES`, the named sizes both themes share after their own table header and app header: the
 *          icon tile, the step and timeline markers, the action bar, the readout, the drawers, the dialogs and the
 *          panel. Each theme spreads it in `layout.sizes` after the two heights it sets itself.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0537 (decision 4: only the header heights move).
 */
import type { ThemeLayout } from "#contracts/types/theme-layout.type";

/** The shared sizes, on the 4px unit where they are control-sized and in rem where they frame content. */
export const LAYOUT_PANEL_SIZES: ThemeLayout["sizes"] = {
  "icon-tile": "calc(var(--spacing) * 9)",
  "step-indicator": "calc(var(--spacing) * 8)",
  "timeline-marker": "calc(var(--spacing) * 8)",
  "action-bar": "calc(var(--spacing) * 11)",
  readout: "8.75rem",
  "drawer-sm": "25rem",
  "drawer-md": "35rem",
  "drawer-lg": "45rem",
  "dialog-sm": "20rem",
  "dialog-md": "28rem",
  "dialog-lg": "36rem",
  "dialog-max-height": "30rem",
  panel: "22rem",
};
