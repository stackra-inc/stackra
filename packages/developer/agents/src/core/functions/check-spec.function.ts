/**
 * Stackra file contract:
 * Purpose: `checkSpec(text, keys, rules)`, what stops a spec from being planned: clarifications not complete, no issue
 *          key, a `[NEEDS CLARIFICATION` marker, and (Stackra rules) an unanswered `## Impact` field.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; ADR 0502; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { IMPACT_FIELDS } from "#core/constants/impact-fields.constant";
import { issueLine } from "#core/functions/issue-line.function";
import { sectionOf } from "#core/functions/section-of.function";
import { stripComments } from "#core/functions/strip-comments.function";
import type { KeyScheme } from "#core/types/key-scheme.type";
import type { SpecRules } from "#core/types/spec-rules.type";

/**
 * The problems; empty means the spec may be planned.
 *
 * @param text - spec.md's text.
 * @param keys - the repository's key scheme.
 * @param rules - the rule set.
 * @example
 * checkSpec(spec, keyScheme(block), SPEC_RULE_SETS.stackra); // []
 */
export function checkSpec(text: string, keys: KeyScheme, rules: SpecRules): string[] {
  const body = stripComments(text);
  const problems: string[] = [];
  if (!/^\*\*Clarifications status\*\*:\s*complete\s*$/im.test(body))
    problems.push("`**Clarifications status**` is not `complete` (run /flow-clarify)");
  if (!issueLine(body, keys))
    problems.push(
      "`**Linear**` (or `**Issue**`) has no issue key (create the issue in the tracker)",
    );
  if (/\[NEEDS CLARIFICATION/i.test(body)) problems.push("a `[NEEDS CLARIFICATION` marker remains");
  if (!rules.impact) return problems;
  const impact = sectionOf(body, "Impact");
  if (impact === undefined) {
    problems.push("the `## Impact` section is missing");
    return problems;
  }
  for (const name of IMPACT_FIELDS) {
    const value = new RegExp(`^- \\*\\*${name}\\*\\*:[ \\t]*(.*)$`, "m").exec(impact)?.[1];
    if (value === undefined) problems.push(`Impact: \`${name}\` is missing`);
    else if (value.trim() === "" || /^\[.*\]$/.test(value.trim()))
      problems.push(`Impact: \`${name}\` is unanswered`);
  }
  return problems;
}
