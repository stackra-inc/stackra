/**
 * Stackra file contract:
 * Purpose: `codePointOrder(left, right)`, the comparator of plain UTF-16 code-unit string order, the order pnpm writes
 *          dependency maps in and oxfmt's package.json sort leaves them in. `localeCompare` differs from it on case
 *          and punctuation, so a template sorted with it could fail the app's `oxfmt --check .` (STA-2869).
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-2869.
 */

/**
 * Negative when `left` sorts first, positive when `right` does, zero when they are equal.
 *
 * @param left - one string.
 * @param right - the other.
 * @example
 * ["b", "B", "a"].sort(codePointOrder); // ["B", "a", "b"]
 */
export function codePointOrder(left: string, right: string): number {
  if (left < right) return -1;
  return left > right ? 1 : 0;
}
