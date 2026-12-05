/**
 * Stackra file contract:
 * Purpose: `DecisionPress`, one press on a decision card as the decision service checks it: the token, the choice,
 *          the note, who pressed and from where.
 * Boundary: a type only. The presser is always the signed-in caller of the surface that carried the press, never a
 *           value the client sends.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 23 and 24, amendment of 2026-12-05: who presses a `named_approval`).
 */
import type { DecisionChoice } from "#contracts/wire/decision-choice.enum";
import type { AssistantCaller } from "#server/types/assistant-caller.type";
import type { PressSource } from "#server/types/press-source.type";

/** One press on a decision card, as the service checks it. */
export interface DecisionPress {
  /** The decision's token (the run approval id). */
  readonly token: string;

  /** Approve, change or reject. */
  readonly decision: DecisionChoice;

  /** The note; a `change` carries its edit request here. */
  readonly note?: string | undefined;

  /** The signed-in caller who pressed the card. */
  readonly presser: AssistantCaller;

  /** Where the press came from. */
  readonly source: PressSource;
}
