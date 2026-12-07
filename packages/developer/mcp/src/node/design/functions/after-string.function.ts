/**
 * Stackra file contract:
 * Purpose: `afterString(text, open)`, the index after the string literal that opens at `open`. A plain quote also ends
 *          at the line end (an apostrophe in JSX text); a backtick runs across lines.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/**
 * Where a string literal ends.
 *
 * @param text - TypeScript or JSX source.
 * @param open - the index of the opening quote.
 * @example
 * afterString('x = "a\\"b";', 4); // 10
 */
export function afterString(text: string, open: number): number {
  const quote = text[open];
  let i = open + 1;
  while (i < text.length && text[i] !== quote) {
    if (text[i] === "\n" && quote !== "`") return i;
    i += text[i] === "\\" ? 2 : 1;
  }
  return Math.min(i + 1, text.length);
}
