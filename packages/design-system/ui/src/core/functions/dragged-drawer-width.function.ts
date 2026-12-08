/**
 * Stackra file contract:
 * Purpose: `draggedDrawerWidth`, a drawer's width while its edge is dragged: a drawer on the right grows as the
 *          pointer moves left and one on the left as it moves right, so it grows towards the page in both reading
 *          directions; held inside the range.
 * Boundary: pure. The edge is physical because a pointer's x is a screen coordinate; the caller turns the reading
 *           direction into it.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); STA-3051.
 */
import { clampDrawerWidth } from "#core/functions/clamp-drawer-width.function";

/**
 * The width after the pointer moved from `startX` to `x`.
 *
 * @param start - the width when the drag began, in pixels.
 * @param startX - the pointer's x when the drag began.
 * @param x - the pointer's x now.
 * @param edge - the screen edge the drawer is docked to.
 * @param viewport - the window's width in pixels.
 * @returns the width held inside the range.
 * @example
 * draggedDrawerWidth(560, 1000, 900, "right", 1600); // 660
 */
export function draggedDrawerWidth(
  start: number,
  startX: number,
  x: number,
  edge: "left" | "right",
  viewport: number,
): number {
  const moved = edge === "right" ? startX - x : x - startX;
  return clampDrawerWidth(start + moved, viewport);
}
