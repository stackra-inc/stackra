/**
 * Stackra file contract:
 * Purpose: the old widths of the deprecated `size` of a drawer addressed by the URL (`RouteDrawer`, `StackedDrawer`,
 *          `OverlayDrawer`): `narrow` (560 px), `standard` (760 px), `wide` (1040 px) and `full`. They stay one minor
 *          release, each drawn at the nearest step of `DrawerWidth`: `narrow` and `standard` as `standard` (640), `wide`
 *          as `wide` (960), `full` as `full`.
 * Boundary: the values only; `ROUTE_DRAWER_SIZE_ALIASES` maps each to its `DrawerWidth`. The names match the new scale
 *           but not its pixels, so the new scale is the separate `width` prop.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0317 (route overlays); STA-3051; owner ruling 2026-12-08 (one drawer
 *          width scale, the old sizes deprecated, STA-3811).
 */

/**
 * The old sizes of a drawer addressed by the URL.
 *
 * @deprecated Since 0.37.0. Use `DrawerWidth` and the drawer's `width`: the old `narrow` (560) and `standard` (760)
 * are `standard` (640), the old `wide` (1040) is `wide` (960). Removed in 0.38.0.
 */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the sizes carry no labels.
export const RouteDrawerSize = Object.freeze(["narrow", "standard", "wide", "full"] as const);

/**
 * One old size of a drawer addressed by the URL.
 *
 * @deprecated Since 0.37.0. Use `DrawerWidth`: the old `narrow` and `standard` are `standard`, the old `wide` is
 * `wide`. Removed in 0.38.0.
 */
export type RouteDrawerSize = (typeof RouteDrawerSize)[number];
