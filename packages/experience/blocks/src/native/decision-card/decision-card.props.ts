/**
 * Stackra file contract:
 * Purpose: `DecisionCardProps`, the props of the native `DecisionCard` in `decision-card.tsx`.
 * Boundary: types only; the component and the `./native/assistant` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decisions 23 and 24).
 */
import type { DecisionAnswer, DecisionRequest } from "@stackra/ai/contracts";

/** Props of the native `DecisionCard`. */
export interface DecisionCardProps {
  /** The decision the run waits on. */
  readonly decision: DecisionRequest;
  /** Sends the answer; true when it was sent. */
  readonly onDecide: (answer: DecisionAnswer) => boolean;
  /** True while the answer is on its way: the buttons are disabled. */
  readonly isPending?: boolean | undefined;
}
