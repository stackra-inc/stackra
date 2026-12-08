/**
 * Stackra file contract:
 * Purpose: `ReasonFieldProps`, the props of the native `ReasonField` in `reason-field.tsx`.
 * Boundary: types only; internal, not in the `./native` barrel.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3049 (a reason before an audited
 *          change).
 */
import type { ReasonProblem } from "#contracts/types/reason-problem.type";
import type { ReasonRule } from "#contracts/types/reason-rule.type";

/** Props of the reason field the native ReasonDialog and HoldConfirmDialog share. */
export interface ReasonFieldProps {
  /** How the reason is asked: its label, hint, whether it is required and its lengths. */
  readonly rule?: ReasonRule | undefined;
  /** The reason typed so far. */
  readonly value: string;
  /** Why the reason was refused, once the person tried to confirm; drawn as the field's error and announced. */
  readonly problem?: ReasonProblem | undefined;
  /** Called with each change of the text. */
  readonly onChange: (value: string) => void;
}
