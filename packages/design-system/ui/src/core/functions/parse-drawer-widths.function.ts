/**
 * Stackra file contract:
 * Purpose: `parseDrawerWidths`, the remembered drawer widths read back from storage: whole-pixel numbers from 400 to
 *          1280, or `"full"` for a drawer set to the full width, keyed by the kind of drawer; a width on a step of the
 *          old scale (560, 760, 1040) comes back as the nearest new step (640, 640, 960); anything else (another
 *          string, a negative, a width no drawer can take, a value that is not an object) is dropped.
 * Boundary: pure; storage is the caller's, which parses the JSON first.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3051 (the width is remembered for each kind of drawer); owner ruling
 *          2026-12-08 (the remembered width follows the new scale, STA-3811; the width menu remembers `full` too).
 */
import { LEGACY_DRAWER_WIDTHS } from "#core/constants/legacy-drawer-widths.constant";
import { ROUTE_DRAWER_RESIZE } from "#core/constants/route-drawer-resize.constant";

/**
 * The valid remembered widths in `raw`.
 *
 * @param raw - whatever the storage held, parsed.
 * @returns the widths by kind of drawer.
 * @example
 * parseDrawerWidths({ invoice: 700, report: "full", order: 760, tiny: 10 }); // { invoice: 700, report: "full", order: 640 }
 */
export function parseDrawerWidths(raw: unknown): Readonly<Record<string, number | "full">> {
  const widths: Record<string, number | "full"> = {};
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return widths;
  const { minWidth, maxWidth } = ROUTE_DRAWER_RESIZE;
  for (const [kind, value] of Object.entries(raw)) {
    if (value === "full") widths[kind] = value;
    else if (
      typeof value === "number" &&
      Number.isFinite(value) &&
      value >= minWidth &&
      value <= maxWidth
    ) {
      const rounded = Math.round(value);
      widths[kind] = LEGACY_DRAWER_WIDTHS[rounded] ?? rounded;
    }
  }
  return widths;
}
