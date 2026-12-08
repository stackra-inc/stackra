/**
 * Stackra file contract:
 * Purpose: `clampDrawerWidth`, a drawer width held inside its range for a window: no narrower than 400 px (the narrow
 *          step), no wider than `drawerMaxWidthOf(viewport)`, in whole pixels; a width that is not a number falls back
 *          to the standard step (640 px).
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3051 (resize to 1280 px); owner ruling 2026-12-08 (the 400, 640 and
 *          960 scale, STA-3811).
 */
import { DRAWER_WIDTHS } from "#core/constants/drawer-widths.constant";
import { ROUTE_DRAWER_RESIZE } from "#core/constants/route-drawer-resize.constant";
import { drawerMaxWidthOf } from "#core/functions/drawer-max-width-of.function";

/**
 * `width` held between 400 px and the widest the window allows.
 *
 * @param width - the asked width in pixels.
 * @param viewport - the window's width in pixels.
 * @returns the width in whole pixels.
 * @example
 * clampDrawerWidth(100, 1600); // 400
 * clampDrawerWidth(5000, 900); // 836
 */
export function clampDrawerWidth(width: number, viewport: number): number {
  if (!Number.isFinite(width)) return DRAWER_WIDTHS.standard;
  return Math.round(
    Math.min(drawerMaxWidthOf(viewport), Math.max(ROUTE_DRAWER_RESIZE.minWidth, width)),
  );
}
