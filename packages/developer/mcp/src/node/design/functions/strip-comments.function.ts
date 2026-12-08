/**
 * Stackra file contract:
 * Purpose: `stripComments(source)`, the source with every comment blanked and every line break kept, so a board check
 *          finding still points at its own line and a word inside a comment is never read as code. Strings are kept.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import { afterString } from "#node/design/functions/after-string.function";

/**
 * The source without comments.
 *
 * @param source - TypeScript or JSX source.
 * @example
 * stripComments("a // b\nc"); // "a     \nc"
 */
export function stripComments(source: string): string {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const ch = source[i] ?? "";
    const next = source[i + 1];
    let end = i + 1;
    let isComment = false;
    if (ch === '"' || ch === "'" || ch === "`") end = afterString(source, i);
    else if (ch === "/" && (next === "/" || next === "*")) {
      const close = next === "/" ? source.indexOf("\n", i) : source.indexOf("*/", i + 2);
      end = close === -1 ? source.length : next === "/" ? close : close + 2;
      isComment = true;
    }
    out += isComment ? source.slice(i, end).replaceAll(/[^\n]/g, " ") : source.slice(i, end);
    i = end;
  }
  return out;
}
