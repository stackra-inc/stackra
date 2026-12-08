/**
 * Stackra file contract:
 * Purpose: `editDistance(a, b)`, the Levenshtein distance between two strings: how the design tools rank the nearest
 *          names to one they do not know.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/**
 * The number of single-character edits that turn `a` into `b`.
 *
 * @param a - one string.
 * @param b - the other.
 * @example
 * editDistance("buton", "button"); // 1
 */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(
        (previous[j] ?? 0) + 1,
        (row[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );
    }
    previous = row;
  }
  return previous[b.length] ?? 0;
}
