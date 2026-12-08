/**
 * Stackra file contract:
 * Purpose: `stackedDrawerWidth`, the width a layer of a drawer stack shows: the top layer's width plus one strip
 *          (`DRAWER_STRIP_WIDTH`, 28 px) for each layer between it and the top, so every lower layer shows one strip on
 *          its exposed edge; `null` when the top layer is full, whose width is the room the area leaves.
 * Boundary: pure; capping a width to the room the window leaves (less a strip for each layer under it) is the caller's.
 * Runtime: isomorphic
 * Governing contract: ADR 0317 (2026-10-28 amendment, stacked overlays); STA-3811 (a lower layer is the top layer's
 *          width plus 28 px per depth).
 */
import { DRAWER_STRIP_WIDTH } from "#core/constants/drawer-strip-width.constant";

/**
 * The width of the layer at `depth` in a stack whose top layer is at `topDepth`.
 *
 * @param topWidth - the top layer's width in pixels, or `null` when it is full.
 * @param depth - the layer's depth, 1 for the drawer at the bottom.
 * @param topDepth - the top layer's depth.
 * @returns the width in pixels, or `null` when the top layer is full.
 * @example
 * stackedDrawerWidth(640, 3, 3); // 640
 * stackedDrawerWidth(640, 1, 3); // 696
 * stackedDrawerWidth(null, 1, 2); // null
 */
export function stackedDrawerWidth(
  topWidth: number | null,
  depth: number,
  topDepth: number,
): number | null {
  if (topWidth === null) return null;
  return topWidth + DRAWER_STRIP_WIDTH * Math.max(0, topDepth - depth);
}
