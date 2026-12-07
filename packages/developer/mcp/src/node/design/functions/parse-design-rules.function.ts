/**
 * Stackra file contract:
 * Purpose: `parseDesignRules(markdown)`, the numbered hard rules of the `stackra-ui` skill: the items under its
 *          `## Hard rules` heading, each split at the first `: ` into the rule and its reason, so the rules have one
 *          source and `design_rules` never carries a copy.
 * Boundary: pure. Throws when the document has no such section, which the caller reports as an invalid source.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import type { DesignRule } from "#node/design/types/design-rule.type";

/**
 * The hard rules of a `SKILL.md`.
 *
 * @param markdown - the skill's text.
 * @throws Error when there is no `## Hard rules` section.
 * @example
 * parseDesignRules("## Hard rules\n1. Use tokens: the theme owns colour.\n");
 * // [{ number: 1, text: "Use tokens: the theme owns colour.", rule: "Use tokens", reason: "the theme owns colour." }]
 */
export function parseDesignRules(markdown: string): DesignRule[] {
  const lines = markdown.split("\n");
  const start = lines.findIndex((line) => /^##\s+Hard rules\s*$/i.test(line));
  if (start === -1) throw new Error('the skill has no "## Hard rules" section');
  const rules: DesignRule[] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^##\s/.test(line)) break;
    const item = /^(\d+)\.\s+(.*\S)\s*$/.exec(line);
    if (item === null) continue;
    const text = item[2] ?? "";
    const colon = text.indexOf(": ");
    rules.push({
      number: Number(item[1]),
      text,
      rule: colon === -1 ? text : text.slice(0, colon),
      reason: colon === -1 ? "" : text.slice(colon + 2),
    });
  }
  return rules;
}
