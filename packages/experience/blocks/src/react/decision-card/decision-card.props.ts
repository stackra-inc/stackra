/**
 * Stackra file contract:
 * Purpose: `DecisionCardProps`, the props of `DecisionCard` in `decision-card.tsx`.
 * Boundary: types only; the component and the `./assistant` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decisions 23 and 24).
 */
import type { DecisionAnswer, DecisionRequest } from "@stackra/ai/contracts";

/** Props of `DecisionCard`. */
export interface DecisionCardProps {
  /** The decision put to the person, from the run state. */
  readonly decision: DecisionRequest;
  /** Answers it: approve, change with a note, or reject. Returns false when the answer could not be sent. */
  readonly onDecide: (answer: DecisionAnswer) => boolean;
  /** True while the answer is on its way: the buttons are disabled. */
  readonly isPending?: boolean | undefined;
}
