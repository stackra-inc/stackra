/**
 * Stackra file contract:
 * Purpose: `drawerLayerSize`, the size a layer of a drawer stack opens at: the size it asks for, except the third
 *          layer, which opens as a page (`full`) whatever it asked for.
 * Boundary: pure; whether the layer may open at all is `canOpenDrawerLayer`'s.
 * Runtime: isomorphic
 * Governing contract: ADR 0317 (2026-10-28 amendment, stacked overlays); STA-3051 (the third opens as a page).
 */
import type { RouteDrawerSize } from "#contracts/enums/route-drawer-size.enum";
import { DRAWER_MAX_DEPTH } from "#core/constants/drawer-max-depth.constant";

/**
 * The size of the layer at `depth`.
 *
 * @param depth - the layer's depth, 1 for the drawer at the bottom.
 * @param asked - the size the layer asks for.
 * @returns `asked`, or `full` from the third layer.
 * @example
 * drawerLayerSize(2, "narrow"); // "narrow"
 * drawerLayerSize(3, "narrow"); // "full"
 */
export function drawerLayerSize(depth: number, asked: RouteDrawerSize): RouteDrawerSize {
  return depth >= DRAWER_MAX_DEPTH ? "full" : asked;
}
