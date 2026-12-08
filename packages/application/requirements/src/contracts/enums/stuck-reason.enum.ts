/**
 * Stackra file contract:
 * Purpose: `StuckReason`, why a scope's requirement sits in the staff queue: the member has been waiting on
 *          themselves, the store has been quiet for too long, or the member asked support for help.
 * Boundary: codes only; `stuckReasonOf` (`#core/functions/stuck-reason-of.function`) decides it from the progress and
 *           the settings' windows.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("Figentra staff see a queue of members stuck on a requirement").
 */
import { Enum, Tone } from "@stackra/contracts";

/**
 * The queue's filter and the chip on each row.
 *
 * @example
 * cases.filter((entry) => entry.reason === StuckReason.SupportRequested);
 */
export const StuckReason = Enum.of({
  /** In progress with no activity for longer than the stuck window. */
  WaitingOnMember: ["waiting_on_member", { tone: Tone.Accent }],
  /** Waiting on the store for longer than the requirement's typical wait (or the stuck window when it has none). */
  WaitingOnStore: ["waiting_on_store", { tone: Tone.Warning }],
  /** The member opened a support conversation that is still open (the requirement is not done). */
  SupportRequested: ["support_requested", { tone: Tone.Danger }],
});

/** One of the codes above. */
export type StuckReason = Enum.Value<typeof StuckReason>;
