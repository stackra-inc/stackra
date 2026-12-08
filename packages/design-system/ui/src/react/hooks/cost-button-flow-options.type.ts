/**
 * Stackra file contract:
 * Purpose: `CostButtonFlowOptions`, what `useCostButton` takes: a CostButton's cost, verb, work and words, whether a
 *          reason or a step-up is asked, the caller's busy state and variant, and the runtime's `toast.undo`.
 * Boundary: types only; internal to the shared React layer, which the web and native CostButton use.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0004 §1; STA-3049.
 */
import type { ActionCost } from "#contracts/enums/action-cost.enum";
import type { ActionDialog } from "#contracts/types/action-dialog.type";
import type { ActionUndo } from "#contracts/types/action-undo.type";
import type { ReasonRule } from "#contracts/types/reason-rule.type";
import type { ToastUndoOptions } from "#contracts/types/toast-undo-options.type";

/** One CostButton's action, as the shared flow reads it. */
export interface CostButtonFlowOptions {
  /** What a mistake would cost; it picks the confirmation. */
  readonly cost: ActionCost;
  /** The verb on the button, which the confirmations repeat. */
  readonly verb: string;
  /** The work, with the reason when one was asked. */
  readonly onAction: (reason?: string) => unknown;
  /** Asks why first, by this rule. */
  readonly reason?: ReasonRule | undefined;
  /** True to ask for a step-up once the person has confirmed. */
  readonly isStepUpRequired?: boolean | undefined;
  /** The Undo toast of a `reversible` action. */
  readonly undo?: ActionUndo | undefined;
  /** The dialog's words, with the name to type for an `irreversible` action. */
  readonly confirm?: (ActionDialog & { readonly name?: string | undefined }) | undefined;
  /** True while the caller's own work runs. */
  readonly isLoading?: boolean | undefined;
  /** The button's variant: a danger variant asks in the danger tone. */
  readonly variant?: string | undefined;
  /** The runtime's `toast.undo`. */
  readonly showUndo: (message: string, options: ToastUndoOptions) => unknown;
}
