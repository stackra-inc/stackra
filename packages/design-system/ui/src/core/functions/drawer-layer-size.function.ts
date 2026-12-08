/**
 * Stackra file contract:
 * Purpose: `drawerLayerSize`, the width a layer of a drawer stack opens at: the width it asks for, except the third
 *          layer, which opens as a page (`full`) whatever it asked for.
 * Boundary: pure; whether the layer may open at all is `canOpenDrawerLayer`'s.
 * Runtime: isomorphic
 * Governing contract: ADR 0317 (2026-10-28 amendment, stacked overlays); STA-3051 (the third opens as a page).
 */
import type { DrawerWidth } from "#contracts/enums/drawer-width.enum";
import { DRAWER_MAX_DEPTH } from "#core/constants/drawer-max-depth.constant";

/**
 * The width of the layer at `depth`.
 *
 * @param depth - the layer's depth, 1 for the drawer at the bottom.
 * @param asked - the width the layer asks for.
 * @returns `asked`, or `full` from the third layer.
 * @example
 * drawerLayerSize(2, "narrow"); // "narrow"
 * drawerLayerSize(3, "narrow"); // "full"
 */
export function drawerLayerSize(depth: number, asked: DrawerWidth): DrawerWidth {
  return depth >= DRAWER_MAX_DEPTH ? "full" : asked;
}
