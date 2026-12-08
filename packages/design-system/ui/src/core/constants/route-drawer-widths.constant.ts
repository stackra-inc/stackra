/**
 * Stackra file contract:
 * Purpose: `ROUTE_DRAWER_WIDTHS`, the three widths a drawer addressed by the URL opens at and snaps to, in pixels:
 *          `narrow` 560, `standard` 760 and `wide` 1040. `full` is the fourth size and has no number: it is the
 *          screen less the insets.
 * Boundary: data only; the resize, the snapping and the remembered width read it (`snapDrawerWidth`,
 *           `useDrawerWidth`).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3051 (sizes 560, 760, 1040 and full).
 */
import type { RouteDrawerSize } from "#contracts/enums/route-drawer-size.enum";

/** The width of each resizable size, in pixels. */
export const ROUTE_DRAWER_WIDTHS: Readonly<Record<Exclude<RouteDrawerSize, "full">, number>> =
  Object.freeze({ narrow: 560, standard: 760, wide: 1040 });
