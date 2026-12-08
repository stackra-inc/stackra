/**
 * Stackra file contract:
 * Purpose: `RequirementStatus`, where a scope stands on one requirement of the Requirements Center: not started, in
 *          progress, waiting on the store, or done.
 * Boundary: codes only, with the tone the UI chip takes; the moves between them are `canMoveTo`'s
 *           (`#core/functions/can-move-to.function`). A requirement nobody touched has no progress row and reads as
 *           `not_started`.
 * Runtime: isomorphic
 * Governing contract: ADR 0545 (owner answer 3); STA-3735.
 */
import { Enum, Tone } from "@stackra/contracts";

/**
 * One case per status, in the order a requirement moves through them.
 *
 * @example
 * Enum.values(RequirementStatus); // ["not_started", "in_progress", "waiting_on_store", "done"]
 */
export const RequirementStatus = Enum.of({
  /** Nobody has started it; the member's next step is the requirement's first guided step. */
  NotStarted: ["not_started", { tone: Tone.Default }],
  /** The member is working on it: the ball is in the member's court (reminders go out after a quiet spell). */
  InProgress: ["in_progress", { tone: Tone.Accent }],
  /** Submitted to Apple or Google and waiting on their answer (D-U-N-S, organisation verification, review). */
  WaitingOnStore: ["waiting_on_store", { tone: Tone.Warning }],
  /** Finished: attested with a recorded answer, or an automatic check passed. */
  Done: ["done", { tone: Tone.Success }],
});

/** One of the codes above. */
export type RequirementStatus = Enum.Value<typeof RequirementStatus>;
