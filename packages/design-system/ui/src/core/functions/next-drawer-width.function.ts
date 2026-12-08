/**
 * Stackra file contract:
 * Purpose: `nextDrawerWidth`, the width an arrow key moves a drawer's resize edge to: the next step up (`1`) or down
 *          (`-1`) of the three that have a number (400, 640, 960) and fit the window, staying put at either end.
 * Boundary: pure; Home and End are the caller's (the narrow step and the widest the window allows).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); WAI-ARIA window splitter pattern; STA-3051; owner ruling 2026-12-08 (the
 *          arrows step through 400, 640 and 960, STA-3811).
 */
import { DRAWER_WIDTHS } from "#core/constants/drawer-widths.constant";
import { drawerMaxWidthOf } from "#core/functions/drawer-max-width-of.function";

/**
 * The step an arrow key moves the drawer to.
 *
 * @param width - the drawer's width now, in pixels.
 * @param direction - `1` for wider, `-1` for narrower.
 * @param viewport - the window's width in pixels.
 * @returns the next step in that direction, or `width` when there is none.
 * @example
 * nextDrawerWidth(400, 1, 1600); // 640
 * nextDrawerWidth(700, -1, 1600); // 640
 */
export function nextDrawerWidth(width: number, direction: 1 | -1, viewport: number): number {
  const widest = drawerMaxWidthOf(viewport);
  const sizes = Object.values(DRAWER_WIDTHS)
    .filter((size) => size <= widest)
    .toSorted((a, b) => a - b);
  const next =
    direction === 1
      ? sizes.find((size) => size > width)
      : sizes.toReversed().find((size) => size < width);
  return next ?? width;
}
