/**
 * Stackra file contract:
 * Purpose: `snapBottomDockSize`, the height a dragged `BottomDock` takes: held inside its range in whole pixels, and
 *          on a step of `BOTTOM_DOCK_SIZE.steps` (120, 220, 360) that lies in that range when the height comes within
 *          8 px of it, so the dock settles on the shell's own heights.
 * Boundary: pure; the steps are 100 px or more apart, so at most one is in reach.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3811 (sizes snap to the shell steps).
 */
import { BOTTOM_DOCK_SIZE } from "#core/constants/bottom-dock-size.constant";

/**
 * The height a drag asking for `size` settles on.
 *
 * @param size - the height the pointer asks for, in pixels.
 * @param minSize - the dock's lowest height.
 * @param maxSize - the dock's highest height.
 * @returns the step within 8 px, or the height held inside the range.
 * @example
 * snapBottomDockSize(226, 120, 480); // 220
 * snapBottomDockSize(300, 120, 480); // 300
 * snapBottomDockSize(900, 120, 480); // 480
 */
export function snapBottomDockSize(size: number, minSize: number, maxSize: number): number {
  const held = Math.round(Math.min(maxSize, Math.max(minSize, size)));
  const near = BOTTOM_DOCK_SIZE.steps.find(
    (step) =>
      step >= minSize && step <= maxSize && Math.abs(step - held) <= BOTTOM_DOCK_SIZE.snapDistance,
  );
  return near ?? held;
}
