/**
 * Stackra file contract:
 * Purpose: the props every runtime's `ReasonDialog` takes: an AlertDialog that asks why before the action runs, and
 *          hands the reason (trimmed) to `onConfirm`, which records it in the change's audit log. A required reason
 *          cannot be empty; with `name`, the person must also type the name of the thing before the confirm button
 *          works.
 * Boundary: types only. The dialog's other props are the AlertDialog's (`isOpen`, `tone`, `icon`, `isLoading`, ...);
 *           its tone defaults to `danger`. The reason is the caller's to store: the dialog never sends it anywhere.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3049, STA-3033 and STA-3360 (a reason and a typed name before an
 *          audited change); WAI-ARIA `alertdialog`; WCAG 2.2 SC 3.3.1, 3.3.2 and 3.3.4.
 */
import type { AlertDialogContractProps } from "#contracts/types/alert-dialog-contract-props.type";
import type { ReasonRule } from "#contracts/types/reason-rule.type";

/** Props shared by the web and native `ReasonDialog`. */
export interface ReasonDialogContractProps extends Omit<
  AlertDialogContractProps,
  "onConfirm" | "cancelLabel" | "isConfirmDisabled"
> {
  /** How the reason is asked: its label, hint, whether it is required (the default) and its lengths. */
  readonly reason?: ReasonRule | undefined;
  /** The name to type before the confirm button works, for a change that cannot be undone: "Acme". */
  readonly name?: string | undefined;
  /** The label of the name field. Defaults to the catalogue's `Type "{name}" to confirm`. */
  readonly nameLabel?: string | undefined;
  /** The cancel button's words. Defaults to the catalogue's "Cancel". */
  readonly cancelLabel?: string | undefined;
  /**
   * Called with the reason, trimmed (empty when an optional reason was left out), once the reason passes its rule.
   * Record it in the audit log here. Return a promise to keep the dialog open and busy until it settles: it closes
   * when the promise resolves and stays open when it rejects.
   */
  readonly onConfirm?: ((reason: string) => unknown) | undefined;
}
