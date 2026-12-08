/**
 * Stackra file contract:
 * Purpose: `DecisionDraft`, a staff decision on a case: what, who and an optional note kept on the case.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3547.
 */
import type { ModerationDecision } from "#contracts/enums/moderation-decision.enum";

/** A decision to apply. */
export interface DecisionDraft {
  /** What staff decided. */
  readonly decision: ModerationDecision;

  /** The deciding staff member's user id. */
  readonly staffId: string;

  /** Why, in the staff member's words. */
  readonly note?: string;
}
