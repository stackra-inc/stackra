/**
 * Stackra file contract:
 * Purpose: `reasonProblemOf`, whether a reason typed before an audited change passes its rule: `required` when a
 *          required reason is empty or only spaces, `too-short` when it has fewer characters than `minLength`, and
 *          nothing when it passes. The reason the caller records is the same text, trimmed.
 * Boundary: pure. Characters are counted by code point, so an emoji or an Arabic letter counts once.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: the same rule on web and native); STA-3049 and STA-3033 (a reason before
 *          an audited change); WCAG 2.2 SC 3.3.1.
 */
import type { ReasonProblem } from "#contracts/types/reason-problem.type";
import type { ReasonRule } from "#contracts/types/reason-rule.type";

/**
 * What is wrong with `text` as a reason under `rule`.
 *
 * @param text - what the person typed
 * @param rule - whether a reason is required (it is unless `isRequired` is false) and its shortest length
 * @returns `required`, `too-short`, or undefined when the reason passes
 * @example
 * reasonProblemOf("   "); // "required"
 * reasonProblemOf("", { isRequired: false }); // undefined
 * reasonProblemOf("late", { minLength: 10 }); // "too-short"
 */
export function reasonProblemOf(
  text: string,
  rule: Pick<ReasonRule, "isRequired" | "minLength"> = {},
): ReasonProblem | undefined {
  const reason = text.trim();
  if (reason === "") return (rule.isRequired ?? true) ? "required" : undefined;
  return [...reason].length < (rule.minLength ?? 0) ? "too-short" : undefined;
}
