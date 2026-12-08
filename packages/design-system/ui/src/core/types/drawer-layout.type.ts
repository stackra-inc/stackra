/**
 * Stackra file contract:
 * Purpose: `DrawerLayout`, the form a drawer addressed by the URL takes at a window width: `wide` (a side drawer with
 *          room for a preview beside it), `side` (a side drawer from the inline end), `sheet` (a bottom sheet) and
 *          `phone` (a bottom sheet, and a form fills the screen).
 * Boundary: types only; `drawerLayoutOf` picks one from `ROUTE_DRAWER_BREAKPOINTS`.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (one declaration per file); STA-3051.
 */

/** The form of a drawer at a window width. */
export type DrawerLayout = "wide" | "side" | "sheet" | "phone";
