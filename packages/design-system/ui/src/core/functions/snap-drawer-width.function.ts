/**
 * Stackra file contract:
 * Purpose: `snapDrawerWidth`, where a resized drawer lands when it is let go: on the nearest of the three sizes (560,
 *          760, 1040) that fits the window when the width is within 40 px of it, otherwise on the width itself, held
 *          inside the range.
 * Boundary: pure; a size wider than the window allows is never snapped to.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3051 (a 40 px snap to 560, 760 and 1040).
 */
import { ROUTE_DRAWER_RESIZE } from "#core/constants/route-drawer-resize.constant";
import { ROUTE_DRAWER_WIDTHS } from "#core/constants/route-drawer-widths.constant";
import { clampDrawerWidth } from "#core/functions/clamp-drawer-width.function";
import { drawerMaxWidthOf } from "#core/functions/drawer-max-width-of.function";

/**
 * The width a drawer let go at `width` settles on.
 *
 * @param width - the width the drag ended at, in pixels.
 * @param viewport - the window's width in pixels.
 * @returns the nearest size within 40 px, or the width held inside the range.
 * @example
 * snapDrawerWidth(780, 1600); // 760
 * snapDrawerWidth(900, 1600); // 900
 */
export function snapDrawerWidth(width: number, viewport: number): number {
  const held = clampDrawerWidth(width, viewport);
  const widest = drawerMaxWidthOf(viewport);
  let nearest: number | undefined;
  for (const size of Object.values(ROUTE_DRAWER_WIDTHS)) {
    const distance = Math.abs(size - held);
    if (size > widest || distance > ROUTE_DRAWER_RESIZE.snapDistance) continue;
    if (nearest === undefined || distance < Math.abs(nearest - held)) nearest = size;
  }
  return nearest ?? held;
}
