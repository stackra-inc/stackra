/**
 * Stackra file contract:
 * Purpose: `LAYOUT_Z_INDEX`, the stacking order both the stackra and Strata themes use, from a layer behind the page to
 *          the tooltip on top.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0501 (tokens v2).
 */
import type { ThemeLayout } from "#contracts/types/theme-layout.type";

/** The z-index of each layer, lowest first. */
export const LAYOUT_Z_INDEX: ThemeLayout["zIndex"] = {
  behind: "-1",
  // The base of a component's own order: a pinned column over the cells scrolling under it.
  pinned: "2",
  raised: "10",
  sticky: "20",
  dock: "30",
  float: "40",
  overlay: "50",
  toast: "60",
  tooltip: "70",
};
