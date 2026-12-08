/**
 * Stackra file contract:
 * Purpose: `CostDialog`, the dialog a CostButton asks in, with the props it is drawn with: the HoldConfirmDialog for an
 *          `irreversible` action, the ReasonDialog when a reason is asked, or the AlertDialog with the caller's words.
 * Boundary: types only; internal to the shared React layer, which the web and native CostButton use. The props are the
 *           shared contracts, so each runtime draws its own dialog with them.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0004 §1; STA-3049.
 */
import type { AlertDialogContractProps } from "#contracts/types/alert-dialog-contract-props.type";
import type { HoldConfirmDialogContractProps } from "#contracts/types/hold-confirm-dialog-contract-props.type";
import type { ReasonDialogContractProps } from "#contracts/types/reason-dialog-contract-props.type";

/** The dialog a CostButton asks in, and its props. */
export type CostDialog =
  | { readonly kind: "hold"; readonly props: HoldConfirmDialogContractProps }
  | { readonly kind: "reason"; readonly props: ReasonDialogContractProps }
  | { readonly kind: "alert"; readonly props: AlertDialogContractProps };
