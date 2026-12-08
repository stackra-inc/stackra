/**
 * Stackra file contract:
 * Purpose: `CostButtonFlow`, what `useCostButton` returns: the confirmation the cost picks, whether the work runs, the
 *          press of the button, the run of a PressAgainButton, and the dialog that asks, if any.
 * Boundary: types only; internal to the shared React layer, which the web and native CostButton use.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0004 §1; STA-3049.
 */
import type { ActionConfirmation } from "#contracts/enums/action-confirmation.enum";
import type { CostDialog } from "#react/hooks/cost-dialog.type";

/** How a CostButton confirms its action, ready to draw. */
export interface CostButtonFlow {
  /** The confirmation the cost picks (`confirmationOf`). */
  readonly confirmation: ActionConfirmation;
  /** True while the work runs, or the caller's own `isLoading`. */
  readonly isBusy: boolean;
  /** Runs the work once confirmed: the PressAgainButton's `onConfirm`. */
  readonly runConfirmed: () => unknown;
  /** The button's press: runs the work at once, or opens the dialog that asks. */
  readonly press: () => void;
  /** The dialog that asks, or undefined when none does. */
  readonly dialog: CostDialog | undefined;
}
