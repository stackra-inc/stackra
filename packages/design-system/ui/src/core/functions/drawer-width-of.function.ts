/**
 * Stackra file contract:
 * Purpose: `drawerWidthOf`, the width a drawer opens at: its `width` when it has one, else the step its deprecated
 *          `size` is drawn at, else `standard`.
 * Boundary: pure; the aliases are the caller's (`DRAWER_SIZE_ALIASES` for the plain Drawer, `ROUTE_DRAWER_SIZE_ALIASES`
 *           for a drawer addressed by the URL).
 * Runtime: isomorphic
 * Governing contract: owner ruling 2026-12-08 (one drawer width scale, the old sizes mapped to the nearest step,
 *          STA-3811).
 */
import type { DrawerWidth } from "#contracts/enums/drawer-width.enum";

/**
 * The width a drawer opens at.
 *
 * @param width - the `width` the caller gave, if any.
 * @param size - the deprecated `size` the caller gave, if any.
 * @param aliases - the step each old size is drawn at.
 * @returns `width`, else the step `size` is drawn at, else `standard`.
 * @example
 * drawerWidthOf("wide", "sm", DRAWER_SIZE_ALIASES); // "wide"
 * drawerWidthOf(undefined, "md", DRAWER_SIZE_ALIASES); // "standard"
 * drawerWidthOf(undefined, undefined, ROUTE_DRAWER_SIZE_ALIASES); // "standard"
 */
export function drawerWidthOf(
  width: DrawerWidth | undefined,
  size: string | undefined,
  aliases: Readonly<Record<string, DrawerWidth>>,
): DrawerWidth {
  if (width !== undefined) return width;
  return (size === undefined ? undefined : aliases[size]) ?? "standard";
}
