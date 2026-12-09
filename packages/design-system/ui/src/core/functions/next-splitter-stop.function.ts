/**
 * Stackra file contract:
 * Purpose: `nextSplitterStop`, the size Shift with an arrow key moves a splitter to: the next stop up (`1`) or down
 *          (`-1`) of its smallest size, the snap steps inside its range and its largest size, staying put at either
 *          end.
 * Boundary: pure; a plain arrow key moves the edge a few pixels instead, and Home and End are the caller's.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); WAI-ARIA window splitter pattern; STA-3811 (Shift moves a handle to the
 *          next step).
 */

/**
 * The stop Shift with an arrow key moves the splitter to.
 *
 * @param value - the size now, in pixels.
 * @param direction - `1` for larger, `-1` for smaller.
 * @param minValue - the smallest size.
 * @param maxValue - the largest size.
 * @param steps - the snap steps, in any order; those outside the range are skipped.
 * @returns the next stop in that direction, or `value` when there is none.
 * @example
 * nextSplitterStop(280, 1, 200, 480, [200, 280, 360, 480]); // 360
 * nextSplitterStop(300, -1, 200, 480, [200, 280, 360, 480]); // 280
 * nextSplitterStop(480, 1, 200, 480, [200, 280, 360, 480]); // 480
 */
export function nextSplitterStop(
  value: number,
  direction: 1 | -1,
  minValue: number,
  maxValue: number,
  steps: readonly number[],
): number {
  const inside = steps.filter((step) => step > minValue && step < maxValue);
  const stops = [minValue, ...inside, maxValue].toSorted((a, b) => a - b);
  const next =
    direction === 1 ? stops.find((stop) => stop > value) : stops.findLast((stop) => stop < value);
  return next ?? value;
}
