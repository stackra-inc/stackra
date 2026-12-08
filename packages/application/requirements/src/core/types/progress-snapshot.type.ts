/**
 * Stackra file contract:
 * Purpose: `ProgressSnapshot`, a scope's progress on one requirement as the isomorphic functions read it: the status,
 *          the recorded answer, the last check and the support conversation.
 * Boundary: type only; `RequirementProgress` rows (node) satisfy it structurally, so the checklist, gate and stuck
 *           functions run the same in a test, a worker or the service without a database.
 * Runtime: isomorphic
 * Governing contract: STA-3735.
 */
import type { RequirementStatus } from "#contracts/enums/requirement-status.enum";
import type { CheckOutcome } from "#contracts/types/check-outcome.type";

/**
 * A requirement with no snapshot reads as not started.
 *
 * @example
 * const snapshot: ProgressSnapshot = { requirementId: "duns_number", status: "in_progress", answer: null, … };
 */
export type ProgressSnapshot = {
  /** The catalogue id. */
  readonly requirementId: string;
  /** Where the scope stands. */
  readonly status: RequirementStatus;
  /** The attested answer; null until one is recorded. */
  readonly answer: string | null;
  /** The last automatic check, with when it ran; null before the first. */
  readonly lastCheck: (CheckOutcome & { readonly at: Date }) | null;
  /** The support conversation about it; null when none was opened. */
  readonly supportConversationId: string | null;
  /** When the status last changed. */
  readonly statusSince: Date;
  /** When anything on it last changed (an answer, a check, a note). */
  readonly updatedAt: Date;
};
