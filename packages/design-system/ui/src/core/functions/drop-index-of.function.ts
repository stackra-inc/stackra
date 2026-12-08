/**
 * Stackra file contract:
 * Purpose: `dropIndexOf(centres, x, isRtl)`, where a tab dropped at the screen position `x` lands among a strip's tabs,
 *          given each tab's centre in strip order: 0 before the first tab, `centres.length` after the last.
 * Boundary: pure. Right to left the strip runs from the right, so it counts the centres right of `x` instead; a
 *           position that is not a number lands first.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3811.
 */

/**
 * The insertion index of a drop at `x`.
 *
 * @example
 * dropIndexOf([50, 150, 250], 160, false); // 2, between the second and the third tab
 */
export function dropIndexOf(centres: readonly number[], x: number, isRtl: boolean): number {
  return centres.filter((centre) => (isRtl ? centre > x : centre < x)).length;
}
