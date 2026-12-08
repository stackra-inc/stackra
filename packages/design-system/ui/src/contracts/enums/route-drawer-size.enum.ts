/**
 * Stackra file contract:
 * Purpose: the widths of a drawer addressed by the URL (`RouteDrawer`, `StackedDrawer`, `OverlayDrawer`): `narrow`
 *          (560 px, a quick create or edit, the default), `standard` (760 px, a record with sections or steps), `wide`
 *          (1040 px, steps with a table or a preview) and `full` (the screen less its insets, for a builder).
 * Boundary: the values only; `ROUTE_DRAWER_WIDTHS` holds the pixels. The older `Drawer` keeps its own `DrawerSize`
 *           (400, 560, 720 and full).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0317 (route overlays); STA-3051.
 */

/** The sizes of a drawer addressed by the URL. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the sizes carry no labels.
export const RouteDrawerSize = Object.freeze(["narrow", "standard", "wide", "full"] as const);

/** One size of a drawer addressed by the URL. */
export type RouteDrawerSize = (typeof RouteDrawerSize)[number];
