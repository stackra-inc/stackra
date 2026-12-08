/**
 * Stackra file contract:
 * Purpose: `drawerMaxWidthOf`, the widest a resized drawer may be in a window: the window less the page strip
 *          (`ROUTE_DRAWER_RESIZE.pageStrip`), never more than 1280 px and never less than 400 px (the narrow step).
 * Boundary: pure; the window width is the caller's (`window.innerWidth`).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3051 (resize to 1280 px); owner ruling 2026-12-08 (from 400 px,
 *          STA-3811).
 */
import { ROUTE_DRAWER_RESIZE } from "#core/constants/route-drawer-resize.constant";

/**
 * The widest a drawer may be resized to in a window of `viewport` pixels.
 *
 * @param viewport - the window's width in pixels.
 * @returns the widest width in pixels.
 * @example
 * drawerMaxWidthOf(1600); // 1280
 * drawerMaxWidthOf(900); // 836
 */
export function drawerMaxWidthOf(viewport: number): number {
  const { minWidth, maxWidth, pageStrip } = ROUTE_DRAWER_RESIZE;
  return Math.max(minWidth, Math.min(maxWidth, viewport - pageStrip));
}
