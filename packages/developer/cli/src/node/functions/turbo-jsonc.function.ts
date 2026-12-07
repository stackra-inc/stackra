/**
 * Stackra file contract:
 * Purpose: `turboJsonc(header, tags, options?)`, the `turbo.jsonc` of a new member as oxfmt writes it: the header
 *          comments, then the object with one member per line (`$schema`, `extends` and the member's `tags`),
 *          two-space indent. A product app (`stackra create`'s starter) sets `trailingComma: "none"` for JSONC, so the
 *          default writes no trailing comma; the Stackra repository keeps oxfmt's default (`"all"`), which
 *          `trailingComma: true` follows (a comma after the last member and after the last broken tag). The tags stay
 *          on one line while `  "tags": [...]` (and its comma) fits the width, else one tag per line, as the
 *          formatter breaks an array that does not fit. Written in place of the one-line object `stackra new` wrote
 *          before, which ran past 100 columns and failed the app's `oxfmt --check .` (STA-2869).
 * Boundary: pure; returns text. The tags come from `turboTagsFor`, so they are plain strings.
 * Runtime: node
 * Governing contract: ADR 0453 (decision 11: the turbo tags); STA-2869.
 */
import { SCAFFOLD_PRINT_WIDTH } from "#node/constants/scaffold-print-width.constant";

/** How the target repository formats JSONC. */
type TurboJsoncOptions = {
  /** A comma after the last member and the last broken tag (oxfmt's default `"all"`, the Stackra repository). */
  readonly trailingComma?: boolean;

  /** The column width; the starter's `printWidth` when absent. */
  readonly width?: number;
};

/**
 * The text of a member's `turbo.jsonc`, ending in a newline.
 *
 * @param header - the comment lines above the object, each with its `// `.
 * @param tags - the member's turbo tags, in order.
 * @param options - the repository's trailing-comma style and width; a product app's when absent.
 * @example
 * turboJsonc(["// Secrets: forbidden"], ["tier:service", "runtime:node"]);
 * // '// Secrets: forbidden\n{\n  "$schema": "https://turborepo.dev/schema.json",\n  "extends": ["//"],\n' +
 * // '  "tags": ["tier:service", "runtime:node"]\n}\n'
 */
export function turboJsonc(
  header: readonly string[],
  tags: readonly string[],
  options: TurboJsoncOptions = {},
): string {
  const width = options.width ?? SCAFFOLD_PRINT_WIDTH;
  // `tags` is the last member, so it carries a comma only in the trailing-comma style.
  const comma = options.trailingComma === true ? "," : "";
  const quoted = tags.map((tag) => JSON.stringify(tag));
  const inline = `  "tags": [${quoted.join(", ")}]${comma}`;
  // The formatter keeps an array on one line while it fits, and otherwise puts each item on its own line.
  const tagLines =
    inline.length <= width
      ? [inline]
      : [
          '  "tags": [',
          ...quoted.map((tag, index) => `    ${tag}${index < quoted.length - 1 ? "," : comma}`),
          `  ]${comma}`,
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
