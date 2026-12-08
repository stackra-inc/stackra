/**
 * Stackra file contract:
 * Purpose: `DrawerWidth`, the one width scale of every side drawer: `narrow` (400 px: a key, an invite, a question, a
 *          role), `standard` (640 px: a record, an approval, a receipt; the default), `wide` (960 px: a set-up, a diff,
 *          a spec, help) and `full` (the space the drawer opens over, less its insets). The plain `Drawer` (web and
 *          native) and the drawers addressed by the URL (`RouteDrawer`, `StackedDrawer`, `OverlayDrawer`) take it as
 *          `width`.
 * Boundary: the values only; `DRAWER_WIDTHS` holds the pixels. The older `DrawerSize` and `RouteDrawerSize` stay one
 *           minor release as the deprecated `size`, each mapped to the nearest step.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); owner ruling 2026-12-08 (one drawer width scale, STA-3811).
 */

/** The drawer widths, narrowest first. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the widths carry no labels.
export const DrawerWidth = Object.freeze(["narrow", "standard", "wide", "full"] as const);

/** One drawer width. */
export type DrawerWidth = (typeof DrawerWidth)[number];
