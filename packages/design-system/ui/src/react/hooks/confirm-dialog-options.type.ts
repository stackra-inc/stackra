/**
 * Stackra file contract:
 * Purpose: `ConfirmDialogOptions`, what `useConfirmDialog` takes: the dialog's open state, controlled or not, whether
 *          the caller's own confirmed work is running, and what to call when the person refuses.
 * Boundary: types only; internal to the shared React layer, which the web and native confirm dialogs use.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0004 §1; STA-3049.
 */
import type { OpenStateContractProps } from "#contracts/types/open-state-contract-props.type";

/** The open state and the refusal of a confirm dialog. */
export interface ConfirmDialogOptions extends OpenStateContractProps {
  /** True while the caller's own confirmed work runs: the dialog is busy and no way out closes it. */
  readonly isLoading?: boolean | undefined;
  /** Called when the person refuses: the cancel button, Escape or the Android back button. */
  readonly onCancel?: (() => void) | undefined;
}
