/**
 * Stackra file contract:
 * Purpose: `RequirementStep`, one numbered step of a requirement's guide: its title, what to do, and an optional link.
 * Boundary: types only; the steps come from the server's requirement catalogue (configuration, not code).
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12); STA-3735.
 */
import type { LocalizedText } from "#contracts/types/localized-text.type";
import type { RequirementStepLink } from "#contracts/types/requirement-step-link.type";

/** One guided step of a requirement. */
export interface RequirementStep {
  /** The step's title per locale. */
  readonly title: LocalizedText;
  /** What to do, per locale. */
  readonly body: LocalizedText;
  /** A page that helps with the step, or null. */
  readonly link: RequirementStepLink | null;
}
