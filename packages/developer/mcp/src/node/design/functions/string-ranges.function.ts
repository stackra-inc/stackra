/**
 * Stackra file contract:
 * Purpose: `stringRanges(text)`, the `[start, end)` of every string literal in comment-free source, quotes included.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import { afterString } from "#node/design/functions/after-string.function";

/**
 * The string literals' ranges.
 *
 * @param text - source with comments blanked.
 * @example
 * stringRanges('a("x", `y`)'); // [[2, 5], [7, 10]]
 */
export function stringRanges(text: string): (readonly [number, number])[] {
  const ranges: (readonly [number, number])[] = [];
  for (let i = 0; i < text.length;) {
    const ch = text[i];
    if (ch === '"' || ch === "'" || ch === "`") {
      const end = afterString(text, i);
      ranges.push([i, end]);
      i = end;
    } else i += 1;
  }
  return ranges;
}
