/**
 * Stackra file contract:
 * Purpose: `BOTTOM_DOCK_SIZE`, the heights of a `BottomDock` in pixels, head included: 220 by default (`default`),
 *          resized from 120 (`min`) to 480 (`max`), with the steps a drag lands on and Shift steps through (`steps`:
 *          120, 220 and 360).
 * Boundary: data only; the dock reads it and hands the steps to its `Splitter`, whose own 8 px are the snap distance
 *           and the arrow keys' move. The head (36 px) and its tabs (28 px) are the dock's classes.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); WAI-ARIA window splitter pattern; STA-3811 (the bottom dock: 220 tall,
 *          120 to 480 by drag, snaps to 120, 220 and 360, arrow keys by 8, Shift by the next step).
 */

/** The heights of a bottom dock. */
export const BOTTOM_DOCK_SIZE = Object.freeze({
  default: 220,
  min: 120,
  max: 480,
  steps: Object.freeze([120, 220, 360]),
});
