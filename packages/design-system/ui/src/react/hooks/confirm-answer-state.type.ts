/**
 * Stackra file contract:
 * Purpose: `ConfirmAnswerState`, what `useConfirmAnswer` returns: the props of the name field and of the reason field,
 *          whether the typed name unlocks the confirm, the reason as given, and the check that shows what is wrong
 *          with the reason before the confirm runs.
 * Boundary: types only; internal to the shared React layer, which the web and native ReasonDialog and
 *           HoldConfirmDialog use.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0004 §1; STA-3049.
 */
import type { ReasonProblem } from "#contracts/types/reason-problem.type";
import type { ReasonRule } from "#contracts/types/reason-rule.type";

/** The name and the reason a confirm dialog asks for, as typed so far. */
export interface ConfirmAnswerState {
  /** The name field's label, value and change handler, or undefined when no name is asked. */
  readonly nameField:
    | {
        readonly label: string;
        readonly value: string;
        readonly onChange: (value: string) => void;
      }
    | undefined;
  /** The reason field's rule, value, problem and change handler; a change clears the problem. */
  readonly reasonField: {
    readonly rule: ReasonRule | undefined;
    readonly value: string;
    readonly problem: ReasonProblem | undefined;
    readonly onChange: (value: string) => void;
  };
  /** True once the typed name matches, or when no name is asked. */
  readonly isUnlocked: boolean;
  /** The reason as typed, trimmed: what reaches `onConfirm` and the audit log. */
  readonly reasonText: string;
  /** Checks the reason against its rule and shows what is wrong; true when no reason is asked or it passes. */
  readonly check: () => boolean;
}
