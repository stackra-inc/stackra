/**
 * Stackra file contract:
 * Purpose: `BOTTOM_DOCK_SIZE`, the heights of a `BottomDock` in pixels, head included: 220 by default (`default`),
 *          resized from 120 (`min`) to 480 (`max`); a drag that comes within 8 px (`snapDistance`) of a step (`steps`:
 *          120, 220 and 360) lands on it, and one arrow key moves the top edge 8 px (`arrowStep`).
 * Boundary: data only; the dock and its size functions (`snapBottomDockSize`, `nextBottomDockSize`) read it. The head
 *           (36 px) and its tabs (28 px) are the dock's classes.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); WAI-ARIA window splitter pattern; STA-3811 (the bottom dock: 220 tall,
 *          120 to 480 by drag, snaps to 120, 220 and 360, arrow keys by 8, Shift by the next step).
 */

/** The heights of a bottom dock. */
export const BOTTOM_DOCK_SIZE = Object.freeze({
  default: 220,
  min: 120,
  max: 480,
  arrowStep: 8,
  snapDistance: 8,
  steps: Object.freeze([120, 220, 360]),
});
