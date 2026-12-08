/**
 * Stackra file contract:
 * Purpose: `snapDrawerWidth`, where a resized drawer lands when it is let go: on the nearest of the three steps that
 *          have a number (400, 640, 960) and fit the window when the width is within 40 px of it, otherwise on the
 *          width itself, held inside the range.
 * Boundary: pure; a step wider than the window allows is never snapped to. `full` is chosen in the width menu, not by a
 *           drag.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3051 (a 40 px snap); owner ruling 2026-12-08 (the snap points are
 *          400, 640 and 960, STA-3811).
 */
import { DRAWER_WIDTHS } from "#core/constants/drawer-widths.constant";
import { ROUTE_DRAWER_RESIZE } from "#core/constants/route-drawer-resize.constant";
import { clampDrawerWidth } from "#core/functions/clamp-drawer-width.function";
import { drawerMaxWidthOf } from "#core/functions/drawer-max-width-of.function";

/**
 * The width a drawer let go at `width` settles on.
 *
 * @param width - the width the drag ended at, in pixels.
 * @param viewport - the window's width in pixels.
 * @returns the nearest step within 40 px, or the width held inside the range.
 * @example
 * snapDrawerWidth(660, 1600); // 640
 * snapDrawerWidth(800, 1600); // 800
 */
export function snapDrawerWidth(width: number, viewport: number): number {
  const held = clampDrawerWidth(width, viewport);
  const widest = drawerMaxWidthOf(viewport);
  let nearest: number | undefined;
  for (const size of Object.values(DRAWER_WIDTHS)) {
    const distance = Math.abs(size - held);
    if (size > widest || distance > ROUTE_DRAWER_RESIZE.snapDistance) continue;
    if (nearest === undefined || distance < Math.abs(nearest - held)) nearest = size;
  }
  return nearest ?? held;
}
