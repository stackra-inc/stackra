/**
 * Stackra file contract:
 * Purpose: `drawerWidthStepOf`, the step of the drawer width scale a drawer is on: `full` for a full drawer, the step
 *          whose pixels its width equals, or none for a width dragged between steps.
 * Boundary: pure; the width menu checks the step it returns.
 * Runtime: isomorphic
 * Governing contract: owner ruling 2026-12-08 (one drawer width scale, STA-3811); STA-3811 (the width menu checks the
 *          current width).
 */
import { DrawerWidth } from "#contracts/enums/drawer-width.enum";
import { DRAWER_WIDTHS } from "#core/constants/drawer-widths.constant";

/**
 * The step a drawer of `width` is on.
 *
 * @param width - the drawer's width in pixels, or `null` when it is full.
 * @returns the step, or `undefined` between steps.
 * @example
 * drawerWidthStepOf(640); // "standard"
 * drawerWidthStepOf(null); // "full"
 * drawerWidthStepOf(700); // undefined
 */
export function drawerWidthStepOf(width: number | null): DrawerWidth | undefined {
  if (width === null) return "full";
  return DrawerWidth.find((step) => step !== "full" && DRAWER_WIDTHS[step] === width);
}
