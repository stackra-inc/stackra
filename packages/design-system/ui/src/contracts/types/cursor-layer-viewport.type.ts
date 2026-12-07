/**
 * Stackra file contract:
 * Purpose: `CursorLayerViewport`, how the surface is panned and zoomed on this screen, so the CursorLayer can turn a
 *          cursor's surface units into screen points: `screen = surface * zoom + pan`.
 * Boundary: types only. The caller's canvas owns its pan and zoom and passes them on each change.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0270 (decision 6); STA-3422.
 */

/** The pan and zoom of the surface under a CursorLayer. */
export interface CursorLayerViewport {
  /** Horizontal pan in screen points (CSS pixels on web), added after the zoom. */
  readonly x: number;
  /** Vertical pan in screen points, added after the zoom. */
  readonly y: number;
  /** Screen points per surface unit; 1 draws the surface at its own size. */
  readonly zoom: number;
}
