/**
 * Stackra file contract:
 * Purpose: `ReasonFieldWords`, what `useReasonField` returns: the reason field's label, hint, whether it is required,
 *          its longest length, and the words for what is wrong with the reason.
 * Boundary: types only; internal to the shared React layer, which the web and native reason fields use.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0004 §1; STA-3049.
 */
import type { ReactNode } from "react";

/** The words and limits of the field a reason is typed into. */
export interface ReasonFieldWords {
  /** The field's label: the rule's, or the catalogue's "Reason". */
  readonly label: ReactNode;
  /** The hint under it: the rule's, or the catalogue's line about the audit log. */
  readonly description: ReactNode;
  /** Whether a reason must be given; true unless the rule says otherwise. */
  readonly isRequired: boolean;
  /** The longest reason taken. */
  readonly maxLength: number;
  /** What is wrong with the reason, in words, or undefined while nothing is. */
  readonly message: string | undefined;
}
