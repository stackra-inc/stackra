/**
 * Stackra file contract:
 * Purpose: `ActionDialog`, the words of the dialog an action asks through: the question, naming the thing, and what
 *          confirming does, which for an action that reaches people names who is reached and for one that moves money
 *          names the amount.
 * Boundary: types only. The confirm button repeats the action's verb unless `confirmLabel` says otherwise.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3049 (confirm by cost); WCAG 2.2 SC
 *          3.3.4.
 */
import type { ReactNode } from "react";

/** The words of an action's confirmation dialog. */
export interface ActionDialog {
  /** The question, naming the thing: "Send the invoice to 12 people?", "Refund SAR 420?". */
  readonly title: ReactNode;
  /** What confirming does: who is reached, the amount and to whom, or what is lost for good. */
  readonly description: ReactNode;
  /** The confirm button's words. Defaults to the action's own verb. */
  readonly confirmLabel?: string | undefined;
  /** The cancel button's words. Defaults to the catalogue's "Cancel". */
  readonly cancelLabel?: string | undefined;
}
