/**
 * Stackra file contract:
 * Purpose: `parseDrawerLayers`, the stacked layers the address keeps open over a drawer: `?layer=guardian.edit` is
 *          `guardian` stacked over the drawer and `edit` over `guardian`. At most two are read, because the drawer and
 *          two stacked layers are the three layers a stack may hold; empty ids are skipped.
 * Boundary: pure; an id that no stacked drawer declares opens nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0317 (decision 2 and the 2026-10-28 amendment, stacked overlays); STA-3051 (`?layer=`).
 */
import { DRAWER_MAX_DEPTH } from "#core/constants/drawer-max-depth.constant";

/**
 * The stacked layer ids in `value`, bottom first.
 *
 * @param value - the `layer` parameter, or null when the address has none.
 * @returns at most two ids.
 * @example
 * parseDrawerLayers("guardian.edit.more"); // ["guardian", "edit"]
 */
export function parseDrawerLayers(value: string | null): readonly string[] {
  return (value ?? "")
    .split(".")
    .filter((id) => id !== "")
    .slice(0, DRAWER_MAX_DEPTH - 1);
}
