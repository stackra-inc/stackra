/**
 * Stackra file contract:
 * Purpose: `DRAWER_SIZE_ALIASES`, the step of the drawer width scale each deprecated `DrawerSize` of the plain `Drawer`
 *          is drawn at, the nearest one: `sm` (400) at `narrow` (400), `md` (560) and `lg` (720) at `standard` (640),
 *          `full` at `full`.
 * Boundary: data only; the web and native `Drawer` read it through `drawerWidthOf`. It goes with `DrawerSize` in the
 *           next minor release.
 * Runtime: isomorphic
 * Governing contract: owner ruling 2026-12-08 (the old sizes stay one minor release, mapped to the nearest step,
 *          STA-3811).
 */
import type { DrawerSize } from "#contracts/enums/drawer-size.enum";
import type { DrawerWidth } from "#contracts/enums/drawer-width.enum";

/** The width each old size of the plain Drawer is drawn at. */
export const DRAWER_SIZE_ALIASES: Readonly<Record<DrawerSize, DrawerWidth>> = Object.freeze({
  sm: "narrow",
  md: "standard",
  lg: "standard",
  full: "full",
});
