/**
 * Stackra file contract:
 * Purpose: `fences(text)`, Markdown's fenced blocks (``` or ~~~, indented too): each opening's language and lines, and
 *          the text without the blocks. Only a fence of the same kind and at least the opening's length closes one,
 *          so a ````md block may quote a ``` one.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-27, FR-28); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import type { FencedText } from "#core/types/fenced-text.type";

/**
 * The blocks and the rest.
 *
 * @param text - Markdown.
 * @example
 * fences("a\n```ts\nx\n```\nb").langs; // ["ts"]
 */
export function fences(text: string): FencedText {
  const langs: string[] = [];
  const bodies: string[][] = [];
  const rest: string[] = [];
  let open: string | undefined;
  for (const line of text.split("\n")) {
    const fence = /^\s*(`{3,}|~{3,})\s*([^\s`]*)/.exec(line);
    const mark = fence?.[1] ?? "";
    if (open === undefined) {
      if (fence) {
        open = mark;
        langs.push((fence[2] ?? "").toLowerCase());
        bodies.push([]);
      } else rest.push(line);
    } else if (fence && mark[0] === open[0] && mark.length >= open.length && !fence[2])
      open = undefined;
    else bodies.at(-1)?.push(line);
  }
  return { langs, bodies, rest: rest.join("\n") };
}
