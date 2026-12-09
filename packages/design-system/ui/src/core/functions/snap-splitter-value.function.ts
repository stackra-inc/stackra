/**
 * Stackra file contract:
 * Purpose: `snapSplitterValue`, the size a splitter settles on: held inside its range in whole pixels, and on the
 *          nearest snap step inside that range when it comes within `snapDistance` of one, so a dragged edge lands on
 *          the shell's own sizes.
 * Boundary: pure; `useResizeHandle` reads it on every drag move, and with no steps to hold a key's size in the range.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); WAI-ARIA window splitter pattern; STA-3811 (sizes snap to the shell
 *          steps).
 */

/**
 * The size a splitter asked for `value` settles on.
 *
 * @param value - the size asked for, in pixels.
 * @param minValue - the smallest size.
 * @param maxValue - the largest size.
 * @param steps - the snap steps; one outside the range is never landed on.
 * @param snapDistance - how close the size must come to a step to land on it, in pixels.
 * @returns the nearest step within the distance, or the size held inside the range.
 * @example
 * snapSplitterValue(276, 200, 480, [200, 280, 360, 480], 8); // 280
 * snapSplitterValue(300, 200, 480, [200, 280, 360, 480], 8); // 300
 * snapSplitterValue(900, 200, 480, [], 8); // 480
 */
export function snapSplitterValue(
  value: number,
  minValue: number,
  maxValue: number,
  steps: readonly number[],
  snapDistance: number,
): number {
  const held = Math.round(Math.min(maxValue, Math.max(minValue, value)));
  let nearest: number | undefined;
  for (const step of steps) {
    const distance = Math.abs(step - held);
    if (step < minValue || step > maxValue || distance > snapDistance) continue;
    if (nearest === undefined || distance < Math.abs(nearest - held)) nearest = step;
  }
  return nearest ?? held;
}
