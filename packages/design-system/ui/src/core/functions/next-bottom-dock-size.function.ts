/**
 * Stackra file contract:
 * Purpose: `nextBottomDockSize`, the height Shift with an arrow key moves a `BottomDock` to: the next stop up (`1`) or
 *          down (`-1`) of its lowest height, the steps of `BOTTOM_DOCK_SIZE.steps` inside its range and its highest,
 *          staying put at either end.
 * Boundary: pure; a plain arrow key moves the edge 8 px instead, and Home and End are the caller's.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); WAI-ARIA window splitter pattern; STA-3811 (Shift moves a handle by the
 *          next step).
 */
import { BOTTOM_DOCK_SIZE } from "#core/constants/bottom-dock-size.constant";

/**
 * The stop Shift with an arrow key moves the dock to.
 *
 * @param size - the dock's height now, in pixels.
 * @param direction - `1` for taller, `-1` for lower.
 * @param minSize - the dock's lowest height.
 * @param maxSize - the dock's highest height.
 * @returns the next stop in that direction, or `size` when there is none.
 * @example
 * nextBottomDockSize(220, 1, 120, 480); // 360
 * nextBottomDockSize(250, -1, 120, 480); // 220
 * nextBottomDockSize(480, 1, 120, 480); // 480
 */
export function nextBottomDockSize(
  size: number,
  direction: 1 | -1,
  minSize: number,
  maxSize: number,
): number {
  const inside = BOTTOM_DOCK_SIZE.steps.filter((step) => step > minSize && step < maxSize);
  const stops = [minSize, ...inside, maxSize];
  const next =
    direction === 1 ? stops.find((stop) => stop > size) : stops.findLast((stop) => stop < size);
  return next ?? size;
}
