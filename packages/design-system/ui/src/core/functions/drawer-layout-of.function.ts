/**
 * Stackra file contract:
 * Purpose: `drawerLayoutOf`, the form a drawer takes in a window: `wide` from 1024 px (a preview may sit beside it),
 *          `side` from 900 px (it opens from the inline end), `sheet` below that (a bottom sheet) and `phone` below
 *          640 px (a bottom sheet, and a form fills the screen).
 * Boundary: pure; the window width is the caller's.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3051 (a bottom sheet below 900 px, a full-screen form below 640 px).
 */
import { ROUTE_DRAWER_BREAKPOINTS } from "#core/constants/route-drawer-breakpoints.constant";
import type { DrawerLayout } from "#core/types/drawer-layout.type";

/**
 * The drawer's form in a window of `viewport` pixels.
 *
 * @param viewport - the window's width in pixels.
 * @returns the form.
 * @example
 * drawerLayoutOf(1280); // "wide"
 * drawerLayoutOf(800); // "sheet"
 */
export function drawerLayoutOf(viewport: number): DrawerLayout {
  const { preview, side, phone } = ROUTE_DRAWER_BREAKPOINTS;
  if (viewport >= preview) return "wide";
  if (viewport >= side) return "side";
  return viewport >= phone ? "sheet" : "phone";
}
