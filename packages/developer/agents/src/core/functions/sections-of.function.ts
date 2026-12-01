/**
 * Stackra file contract:
 * Purpose: `sectionsOf(body, title)`, the `##` to `####` sections whose title matches: each runs to the next heading
 *          of its level or higher, so its subsections are part of it.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-26, FR-28); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import type { MarkdownSection } from "#core/types/markdown-section.type";

/**
 * The sections, in order.
 *
 * @param body - Markdown.
 * @param title - tested against each heading's text.
 * @example
 * sectionsOf("## A\nx\n### B\ny\n## C\n", /^A$/)[0]?.text; // "x\n### B\ny"
 */
export function sectionsOf(body: string, title: RegExp): MarkdownSection[] {
  const lines = body.split("\n");
  const found: MarkdownSection[] = [];
  for (const [i, line] of lines.entries()) {
    const heading = /^(#{2,4}) (.*)$/.exec(line);
    if (!heading || !title.test(heading[2] ?? "")) continue;
    const level = (heading[1] ?? "").length;
    const end = lines.findIndex(
      (next, j) => j > i && (/^(#{1,6}) /.exec(next)?.[1]?.length ?? 7) <= level,
    );
    found.push({
      title: (heading[2] ?? "").trim(),
      text: lines.slice(i + 1, end === -1 ? undefined : end).join("\n"),
    });
  }
  return found;
}
