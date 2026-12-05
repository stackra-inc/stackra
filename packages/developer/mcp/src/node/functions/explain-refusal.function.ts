/**
 * Stackra file contract:
 * Purpose: `explainRefusal(refusals, code)`, the text of the local MCP's `refusal_explain` tool: one code's summary,
 *          severity, phase, cause, fix and docs anchor as Markdown; with no code, every code and its summary, one per
 *          line; for a code the catalogue does not hold, an error result that names the codes sharing its first word,
 *          so an agent that mistyped a code finds the right one.
 * Boundary: pure: reads only the rows it is given (the published catalogue `@stackra/cli` passes in), offline, and
 *           writes nothing. A code is normalised by `refusalCodeOf` (trimmed, lower-cased, snake_case, at most 64
 *           characters), as the resource and the prompt do; input that is no code is never echoed back.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: local mode, read-only tools); STA-3294 question 8 (the published
 *                     refusal catalogue).
 */
import { refusalCodeOf } from "#node/functions/refusal-code-of.function";
import type { LocalRefusal } from "#node/types/local-refusal.type";

/** The tool result: Markdown text, and whether it is an error. */
type Explanation = { readonly text: string; readonly isError: boolean };

/** The most codes listed as near matches of an unknown code. */
const NEAR_LIMIT = 12;

/**
 * Explains one refusal code, or lists them all.
 *
 * @param refusals - the published catalogue rows.
 * @param code - the code to explain; `undefined` or blank lists every code.
 * @returns the Markdown text, with `isError` set when the catalogue is empty or the code is unknown.
 * @example
 * explainRefusal(rows, "identity_collision").text; // "# `identity_collision`\n\nTwo declarations …"
 */
export function explainRefusal(
  refusals: readonly LocalRefusal[],
  code: string | undefined,
): Explanation {
  if (refusals.length === 0)
    return {
      text: "The refusal catalogue is not loaded in this server; read @stackra/gen/refusals.json instead.",
      isError: true,
    };
  if (code === undefined || code.trim() === "")
    return {
      text: [
        `${refusals.length} gen refusal codes; call refusal_explain with one code for its cause and fix.`,
        "",
        ...refusals.map((row) => `- \`${row.code}\` (${row.severity}): ${row.summary}`),
      ].join("\n"),
      isError: false,
    };
  const wanted = refusalCodeOf(code);
  if (wanted === undefined)
    return {
      text: "That is not a refusal code: a code is snake_case, such as `identity_collision`. Call refusal_explain with no code to list every code.",
      isError: true,
    };
  const row = refusals.find((each) => each.code === wanted);
  if (row === undefined) {
    // Codes share their first word with their family (`migration_…`, `slot_…`), so that is the useful hint.
    const family = `${wanted.split("_")[0] ?? wanted}_`;
    const near = refusals
      .filter((each) => each.code.startsWith(family))
      .slice(0, NEAR_LIMIT)
      .map((each) => `\`${each.code}\``);
    return {
      text:
        `Unknown refusal code: \`${wanted}\`.` +
        (near.length > 0 ? ` Codes in the same family: ${near.join(", ")}.` : "") +
        " Call refusal_explain with no code to list every code.",
      isError: true,
    };
  }
  return {
    text: [
      `# \`${row.code}\``,
      "",
      row.summary,
      "",
      `- Severity: ${row.severity}`,
      `- Phase: ${row.phase}`,
      `- Cause: ${row.cause}`,
      `- Fix: ${row.fix}`,
      `- Docs: ${row.docs}`,
    ].join("\n"),
    isError: false,
  };
}
