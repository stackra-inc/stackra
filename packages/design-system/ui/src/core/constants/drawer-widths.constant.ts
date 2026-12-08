/**
 * Stackra file contract:
 * Purpose: `DRAWER_WIDTHS`, the pixels of the drawer width scale: `narrow` 400, `standard` 640 and `wide` 960. `full`
 *          is the fourth step and has no number: it is the space the drawer opens over, less its insets.
 * Boundary: data only, shared by every runtime: the web `Drawer`, the native `Drawer` on a tablet, and the drawers
 *           addressed by the URL, whose resize, snapping, arrow keys, width menu and remembered width read it
 *           (`snapDrawerWidth`, `nextDrawerWidth`, `useDrawerWidth`).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); owner ruling 2026-12-08 (one drawer width scale: 400, 640, 960 and full,
 *          STA-3811).
 */
import type { DrawerWidth } from "#contracts/enums/drawer-width.enum";

/** The width of each step that has a number, in pixels. */
export const DRAWER_WIDTHS: Readonly<Record<Exclude<DrawerWidth, "full">, number>> = Object.freeze({
  narrow: 400,
  standard: 640,
  wide: 960,
});
