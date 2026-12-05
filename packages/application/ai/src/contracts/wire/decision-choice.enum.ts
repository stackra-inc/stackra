/**
 * Stackra file contract:
 * Purpose: `DecisionChoice`, what the person chose on a decision card: approve, change (a reject with an edit request
 *          the model sees) or reject.
 * Boundary: an enum (`Enum.of`), snake_case codes (ADR 0231). The `decide` client message carries one; `change` must
 *           carry its note, the edit request. Only a press from an accepted source decides; typed text and the model
 *           never do (the server checks this, phase 2).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 23).
 */
import { Enum } from "@stackra/contracts";

/**
 * What the person chose on a decision card.
 *
 * @example
 * client.decide({ token, decision: DecisionChoice.Change, note: "Send it on Monday instead" });
 */
export const DecisionChoice = Enum.of({
  /** Run the proposed action as previewed. */
  Approve: "approve",
  /** Do not run it; the note asks the model for a changed proposal. */
  Change: "change",
  /** Do not run it. */
  Reject: "reject",
});

/** One of the codes above. */
export type DecisionChoice = Enum.Value<typeof DecisionChoice>;
