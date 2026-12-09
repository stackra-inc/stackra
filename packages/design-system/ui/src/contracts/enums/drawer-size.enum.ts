/**
 * Stackra file contract:
 * Purpose: the old widths of the plain `Drawer`'s deprecated `size`: `sm` (400 px), `md` (560 px), `lg` (720 px) and
 *          `full`. They stay one minor release, each drawn at the nearest step of `DrawerWidth`: `sm` as `narrow`
 *          (400), `md` and `lg` as `standard` (640), `full` as `full`.
 * Boundary: the values only; `DRAWER_SIZE_ALIASES` maps each to its `DrawerWidth`. A top or bottom drawer is always the
 *           full width less its insets.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); owner request 2026-10-29 (STA-1371, the floating drawer); owner ruling
 *          2026-12-08 (one drawer width scale, the old sizes deprecated, STA-3811).
 */

/**
 * The old drawer sizes.
 *
 * @deprecated Since 0.37.0. Use `DrawerWidth` and the drawer's `width`: `sm` is `narrow`, `md` and `lg` are
 * `standard`. Removed in 0.38.0.
 */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the sizes carry no labels.
export const DrawerSize = Object.freeze(["sm", "md", "lg", "full"] as const);

/**
 * One old drawer size.
 *
 * @deprecated Since 0.37.0. Use `DrawerWidth`: `sm` is `narrow`, `md` and `lg` are `standard`. Removed in 0.38.0.
 */
export type DrawerSize = (typeof DrawerSize)[number];
