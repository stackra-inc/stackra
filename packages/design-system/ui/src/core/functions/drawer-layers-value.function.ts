/**
 * Stackra file contract:
 * Purpose: `drawerLayersValue`, the `layer` parameter that addresses the open stacked layers: their ids joined by
 *          dots, bottom first, or null when none is open, so a drawer with no layer over it carries no parameter.
 * Boundary: pure; the inverse of `parseDrawerLayers`.
 * Runtime: isomorphic
 * Governing contract: ADR 0317 (2026-10-28 amendment, stacked overlays); STA-3051 (`?layer=`).
 */

/**
 * The parameter value of the open stacked layers.
 *
 * @param layers - the open layer ids, bottom first.
 * @returns the ids joined by dots, or null for none.
 * @example
 * drawerLayersValue(["guardian", "edit"]); // "guardian.edit"
 */
export function drawerLayersValue(layers: readonly string[]): string | null {
  return layers.length > 0 ? layers.join(".") : null;
}
