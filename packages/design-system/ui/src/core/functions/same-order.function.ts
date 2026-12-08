/**
 * Stackra file contract:
 * Purpose: `sameOrder(a, b)`, whether two id lists hold the same ids in the same order, so a list that publishes the
 *          order it already published wakes no reader.
 * Boundary: pure; compares by value, item by item.
 * Runtime: isomorphic
 * Governing contract: STA-3747 (plan S4, owner approval 2026-12-08).
 */

/**
 * Whether `a` and `b` are the same order.
 *
 * @param a - the order held now, if any.
 * @param b - the order offered.
 * @returns true when both hold the same ids in the same order.
 * @example
 * sameOrder(["a", "b"], ["a", "b"]); // true
 * sameOrder(["a", "b"], ["b", "a"]); // false
 */
export function sameOrder(a: readonly string[] | undefined, b: readonly string[]): boolean {
  return a !== undefined && a.length === b.length && a.every((id, index) => id === b[index]);
}
