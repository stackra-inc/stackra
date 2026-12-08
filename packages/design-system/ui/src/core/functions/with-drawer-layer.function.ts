/**
 * Stackra file contract:
 * Purpose: `withDrawerLayer`, the open stacked layers after the layer in slot `index` (0 for the first layer over the
 *          drawer) opens as `id` or closes (null). Everything above the slot goes, because a layer closes with the
 *          layers stacked over it.
 * Boundary: pure; returns a new list.
 * Runtime: isomorphic
 * Governing contract: ADR 0317 (2026-10-28 amendment, stacked overlays); STA-3051 (`?layer=`).
 */

/**
 * The layers after slot `index` changed.
 *
 * @param layers - the open layer ids, bottom first.
 * @param index - the slot that changed, from 0.
 * @param id - the layer that opened there, or null when it closed.
 * @returns the new open layer ids.
 * @example
 * withDrawerLayer(["guardian"], 1, "edit"); // ["guardian", "edit"]
 * withDrawerLayer(["guardian", "edit"], 0, null); // []
 */
export function withDrawerLayer(
  layers: readonly string[],
  index: number,
  id: string | null,
): readonly string[] {
  const kept = layers.slice(0, Math.max(0, index));
  return id === null ? kept : [...kept, id];
}
