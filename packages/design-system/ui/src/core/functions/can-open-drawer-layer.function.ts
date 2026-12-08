/**
 * Stackra file contract:
 * Purpose: `canOpenDrawerLayer`, whether a drawer may open at a depth of the stack: the drawer itself (1) and two
 *          layers over it (2 and 3); a fourth is refused.
 * Boundary: pure; the depth counts from the drawer at the bottom.
 * Runtime: isomorphic
 * Governing contract: ADR 0317 (2026-10-28 amendment, stacked overlays); STA-3051 (at most three layers).
 */
import { DRAWER_MAX_DEPTH } from "#core/constants/drawer-max-depth.constant";

/**
 * Whether a layer at `depth` may open.
 *
 * @param depth - the layer's depth, 1 for the drawer at the bottom.
 * @returns true from 1 to 3.
 * @example
 * canOpenDrawerLayer(3); // true
 * canOpenDrawerLayer(4); // false
 */
export function canOpenDrawerLayer(depth: number): boolean {
  return Number.isInteger(depth) && depth >= 1 && depth <= DRAWER_MAX_DEPTH;
}
