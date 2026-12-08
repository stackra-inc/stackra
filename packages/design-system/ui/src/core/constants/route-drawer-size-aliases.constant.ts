/**
 * Stackra file contract:
 * Purpose: `ROUTE_DRAWER_SIZE_ALIASES`, the step of the drawer width scale each deprecated `RouteDrawerSize` of a
 *          drawer addressed by the URL is drawn at, the nearest one: the old `narrow` (560) and `standard` (760) at
 *          `standard` (640), the old `wide` (1040) at `wide` (960), `full` at `full`.
 * Boundary: data only; `OverlayDrawer` reads it through `drawerWidthOf`. It goes with `RouteDrawerSize` in the next
 *           minor release.
 * Runtime: isomorphic
 * Governing contract: owner ruling 2026-12-08 (the old sizes stay one minor release, mapped to the nearest step,
 *          STA-3811).
 */
import type { DrawerWidth } from "#contracts/enums/drawer-width.enum";
import type { RouteDrawerSize } from "#contracts/enums/route-drawer-size.enum";

/** The width each old size of a drawer addressed by the URL is drawn at. */
export const ROUTE_DRAWER_SIZE_ALIASES: Readonly<Record<RouteDrawerSize, DrawerWidth>> =
  Object.freeze({ narrow: "standard", standard: "standard", wide: "wide", full: "full" });
