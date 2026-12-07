/**
 * Stackra file contract:
 * Purpose: `codePointOrder(left, right)`, the comparator of plain string order (`<` on UTF-16 code units, the same as
 *          code-point order for every character below U+10000, so for every npm name), the order pnpm writes
 *          dependency maps in and oxfmt's package.json sort leaves them in. It is what `sort()` does with no
 *          comparator, named so a template states the order it relies on. `localeCompare` differs from it on case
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
