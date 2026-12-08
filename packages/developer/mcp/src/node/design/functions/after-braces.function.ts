/**
 * Stackra file contract:
 * Purpose: `afterBraces(text, open)`, the index after the `}` that closes the `{` at `open`, skipping strings.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import { afterString } from "#node/design/functions/after-string.function";

/**
 * Where a brace block ends.
 *
 * @param text - TypeScript or JSX source.
 * @param open - the index of the `{`.
 * @example
 * afterBraces("{ a: { b: '}' } } x", 0); // 17
 */
export function afterBraces(text: string, open: number): number {
  let depth = 0;
  let i = open;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"' || ch === "'" || ch === "`") {
      i = afterString(text, i);
      continue;
    }
    if (ch === "{") depth += 1;
    if (ch === "}") {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
    i += 1;
  }
  return text.length;
}
