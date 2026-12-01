/**
 * Stackra file contract:
 * Purpose: `cursorRule(raw, sourceRel)`, one `.agents/rules/<name>.md` as a Cursor project rule (`.cursor/rules/
 *          <name>.mdc`): `always: true` is `alwaysApply`, `applies_to` globs are `globs`, the description carries over
 *          (a `manual` rule is one the agent pulls in by its description), then the generated marker and the body.
 * Boundary: pure; a string result names why the source cannot be read.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decision 9); STA-2941.
 */
import { generatedMarker } from "#core/functions/generated-marker.function";
import { parseFrontMatter } from "#core/functions/parse-front-matter.function";

/**
 * The rule file, or why the source cannot be read.
 *
 * @param raw - the rule source's text.
 * @param sourceRel - its repository-relative path.
 * @returns the `.mdc` text, or the reason.
 * @example
 * cursorRule("---\ntitle: T\nalways: true\ndescription: d\n---\n# T\n", ".agents/rules/t.md"); // { text: "---\n…" }
 */
export function cursorRule(raw: string, sourceRel: string): { readonly text: string } | string {
  const parsed = parseFrontMatter(raw);
  if (typeof parsed === "string") return parsed;
  const { data, body } = parsed;
  const globs = Array.isArray(data.applies_to) ? data.applies_to.map(String) : [];
  const lines = [
    `description: ${JSON.stringify(String(data.description ?? data.title ?? ""))}`,
    `globs: ${globs.join(",")}`,
    `alwaysApply: ${data.always === true}`,
  ];
  return {
    text: [
      `---\n${lines.join("\n")}\n---`,
      generatedMarker(sourceRel),
      body.replace(/^\n+/, "").replace(/\s+$/, "\n"),
    ].join("\n\n"),
  };
}
