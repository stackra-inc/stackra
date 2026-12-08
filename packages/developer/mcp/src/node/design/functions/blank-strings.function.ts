/**
 * Stackra file contract:
 * Purpose: `blankStrings(text)`, the source with the inside of every string literal blanked and every line break kept,
 *          so "treat as any other" in a message is never read as a cast and a `?` in text never opens a ternary.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import { stringRanges } from "#node/design/functions/string-ranges.function";

/**
 * The source with blank strings.
 *
 * @param text - source with comments blanked.
 * @example
 * blankStrings('a("as any")'); // 'a("      ")'
 */
export function blankStrings(text: string): string {
  let out = "";
  let from = 0;
  for (const [start, end] of stringRanges(text)) {
    out += text.slice(from, start + 1) + text.slice(start + 1, end - 1).replaceAll(/[^\n]/g, " ");
    from = end - 1;
  }
  return out + text.slice(from);
}
