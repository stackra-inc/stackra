/**
 * Stackra file contract:
 * Purpose: `parseDrawerWidths`, the remembered drawer widths read back from storage: only whole-pixel numbers from
 *          480 to 1280, keyed by the kind of drawer; anything else (a string, a negative, a width no drawer can take,
 *          a value that is not an object) is dropped.
 * Boundary: pure; storage is the caller's, which parses the JSON first.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3051 (the width is remembered for each kind of drawer).
 */
import { ROUTE_DRAWER_RESIZE } from "#core/constants/route-drawer-resize.constant";

/**
 * The valid remembered widths in `raw`.
 *
 * @param raw - whatever the storage held, parsed.
 * @returns the widths by kind of drawer.
 * @example
 * parseDrawerWidths({ invoice: 700, broken: "x", tiny: 10 }); // { invoice: 700 }
 */
export function parseDrawerWidths(raw: unknown): Readonly<Record<string, number>> {
  const widths: Record<string, number> = {};
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return widths;
  const { minWidth, maxWidth } = ROUTE_DRAWER_RESIZE;
  for (const [kind, value] of Object.entries(raw)) {
    if (
      typeof value === "number" &&
      Number.isFinite(value) &&
      value >= minWidth &&
      value <= maxWidth
    )
      widths[kind] = Math.round(value);
  }
  return widths;
}
