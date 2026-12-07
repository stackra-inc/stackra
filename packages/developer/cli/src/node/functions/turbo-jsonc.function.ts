/**
 * Stackra file contract:
 * Purpose: `turboJsonc(header, tags, width?)`, the `turbo.jsonc` of a new member as oxfmt writes it under the
 *          starter's config: the header comments, then the object with one member per line (`$schema`, `extends`
 *          and the member's `tags`), two-space indent, no trailing comma (the starter's JSONC override). The tags
 *          stay on one line while `  "tags": [...]` fits `width`, else one tag per line, as the formatter breaks an
 *          array that does not fit. Written in place of the one-line object `stackra new` wrote before, which ran
 *          past 100 columns and failed the app's `oxfmt --check .` (STA-2869).
 * Boundary: pure; returns text. The tags come from `turboTagsFor`, so they are plain strings.
 * Runtime: node
 * Governing contract: ADR 0453 (decision 11: the turbo tags); STA-2869.
 */
import { SCAFFOLD_PRINT_WIDTH } from "#node/constants/scaffold-print-width.constant";

/**
 * The text of a member's `turbo.jsonc`, ending in a newline.
 *
 * @param header - the comment lines above the object, each with its `// `.
 * @param tags - the member's turbo tags, in order.
 * @param width - the column width; the starter's `printWidth` when absent.
 * @example
 * turboJsonc(["// Secrets: forbidden"], ["tier:service", "runtime:node"]);
 * // '// Secrets: forbidden\n{\n  "$schema": "https://turborepo.dev/schema.json",\n  "extends": ["//"],\n' +
 * // '  "tags": ["tier:service", "runtime:node"]\n}\n'
 */
export function turboJsonc(
  header: readonly string[],
  tags: readonly string[],
  width: number = SCAFFOLD_PRINT_WIDTH,
): string {
  const quoted = tags.map((tag) => JSON.stringify(tag));
  const inline = `  "tags": [${quoted.join(", ")}]`;
  // The formatter keeps an array on one line while it fits, and otherwise puts each item on its own line.
  const tagLines =
    inline.length <= width
      ? [inline]
      : [
          '  "tags": [',
          ...quoted.map((tag, index) => `    ${tag}${index < quoted.length - 1 ? "," : ""}`),
          "  ]",
        ];
  return [
    ...header,
    "{",
    '  "$schema": "https://turborepo.dev/schema.json",',
    '  "extends": ["//"],',
    ...tagLines,
    "}",
    "",
  ].join("\n");
}
