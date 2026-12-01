/**
 * Stackra file contract:
 * Purpose: `checkApprovals(text, status)`, the approval stops of ADR 0502: a feature spec is approved at Planned before
 *          Tasked; a big spec at Clarified before Planned and at Planned before Tasked; both name the `**Approver**`.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0502 (approval stops); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { approvalsAt } from "#core/functions/approvals-at.function";
import { atLeast } from "#core/functions/at-least.function";
import { statusWordOf } from "#core/functions/status-word-of.function";
import { stripComments } from "#core/functions/strip-comments.function";
import { tierOf } from "#core/functions/tier-of.function";

/**
 * The missing approvals and approver.
 *
 * @param text - spec.md's text.
 * @param status - the status to check for (default: the declared one).
 * @example
 * checkApprovals("**Tier**: feature\n**Status**: Tasked\n**Approver**: owner"); // one missing Planned approval
 */
export function checkApprovals(text: string, status: string = statusWordOf(text)): string[] {
  const tier = tierOf(text);
  if (tier !== "feature" && tier !== "big") return [];
  if (status === "abandoned" || status === "superseded") return [];
  const problems: string[] = [];
  if (atLeast(status, "planned") && !/^\*\*Approver\*\*:\s*\S/m.test(stripComments(text)))
    problems.push(
      `a ${tier} spec names its \`**Approver**\` (the owner, or the leader for a technical-only stop; ADR 0502)`,
    );
  for (const stop of tier === "big" ? ["clarified", "planned"] : ["planned"]) {
    const next = stop === "clarified" ? "planned" : "tasked";
    if (atLeast(status, next) && approvalsAt(text, stop).length === 0)
      problems.push(
        `status ${status} needs the ${stop.charAt(0).toUpperCase()}${stop.slice(1)} approval of a ${tier} spec: "Approved by <who> <YYYY-MM-DD>" on that stage (ADR 0502)`,
      );
  }
  return problems;
}
