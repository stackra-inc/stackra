/**
 * Stackra file contract:
 * Purpose: `checkPlan(plan, spec, rules)`, the Planned rules for plan.md: no `[NEEDS CLARIFICATION`; (Stackra rules)
 *          every Constitution Check row PASS or N/A with a reason, the saas, on-prem and air-gapped deploy-mode rows,
 *          and every live FR validated by a property.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; ADR 0502; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { sectionOf } from "#core/functions/section-of.function";
import { stripComments } from "#core/functions/strip-comments.function";
import { tableRows } from "#core/functions/table-rows.function";
import { unvalidatedRequirements } from "#core/functions/unvalidated-requirements.function";
import type { SpecRules } from "#core/types/spec-rules.type";

/**
 * The plan's problems under the rule set.
 *
 * @param plan - plan.md's text.
 * @param spec - spec.md's text.
 * @param rules - the rule set.
 * @example
 * checkPlan(plan, spec, SPEC_RULE_SETS.stackra); // []
 */
export function checkPlan(plan: string, spec: string, rules: SpecRules): string[] {
  const problems: string[] = [];
  const body = stripComments(plan);
  if (/\[NEEDS CLARIFICATION/i.test(body))
    problems.push("plan.md: a `[NEEDS CLARIFICATION` marker remains");
  if (!rules.constitution)
    return [...problems, ...(rules.properties ? unvalidatedRequirements(plan, spec) : [])];
  const constitution = sectionOf(body, "Constitution Check");
  if (constitution === undefined)
    problems.push("plan.md: the `## Constitution Check` table is missing");
  for (const [law = "", result, note] of tableRows(constitution)) {
    if (!/^(PASS|N\/A)$/i.test(result ?? ""))
      problems.push(
        `plan.md: Constitution Check \`${law}\` is \`${result ?? ""}\`, not PASS or N/A`,
      );
    else if (/^N\/A$/i.test(result ?? "") && !note)
      problems.push(`plan.md: Constitution Check \`${law}\` is N/A without a reason`);
  }
  const modes = new Set(
    tableRows(sectionOf(body, "Deploy modes")).map(([m = ""]) => m.toLowerCase()),
  );
  for (const mode of ["saas", "on-prem", "air-gapped"])
    if (!modes.has(mode)) problems.push(`plan.md: Deploy modes has no \`${mode}\` row`);
  if (rules.properties) problems.push(...unvalidatedRequirements(plan, spec));
  return problems;
}
