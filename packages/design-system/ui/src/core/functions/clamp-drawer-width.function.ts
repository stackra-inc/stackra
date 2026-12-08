/**
 * Stackra file contract:
 * Purpose: `clampDrawerWidth`, a drawer width held inside its range for a window: no narrower than 480 px, no wider
 *          than `drawerMaxWidthOf(viewport)`, in whole pixels; a width that is not a number falls back to the narrow
 *          size (560 px).
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3051 (resize from 480 to 1280 px).
 */
import { ROUTE_DRAWER_RESIZE } from "#core/constants/route-drawer-resize.constant";
import { ROUTE_DRAWER_WIDTHS } from "#core/constants/route-drawer-widths.constant";
import { drawerMaxWidthOf } from "#core/functions/drawer-max-width-of.function";

/**
 * `width` held between 480 px and the widest the window allows.
 *
 * @param width - the asked width in pixels.
 * @param viewport - the window's width in pixels.
 * @returns the width in whole pixels.
 * @example
 * clampDrawerWidth(100, 1600); // 480
 * clampDrawerWidth(5000, 900); // 836
 */
export function clampDrawerWidth(width: number, viewport: number): number {
  if (!Number.isFinite(width)) return ROUTE_DRAWER_WIDTHS.narrow;
  return Math.round(
    Math.min(drawerMaxWidthOf(viewport), Math.max(ROUTE_DRAWER_RESIZE.minWidth, width)),
  );
}
