/**
 * Stackra file contract:
 * Purpose: `ReasonDialogProps`, the props of the web `ReasonDialog` in `reason-dialog.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3049.
 */
import type { ReasonDialogContractProps } from "#contracts/types/reason-dialog-contract-props.type";
import type { AlertDialogProps } from "#react/alert-dialog/alert-dialog.props";

/**
 * Props of the web ReasonDialog: the shared contract plus the web AlertDialog's own dialog props, passed through
 * (`className`, `id`, `data-*`).
 */
export type ReasonDialogProps = ReasonDialogContractProps &
  Omit<AlertDialogProps, keyof ReasonDialogContractProps | "isConfirmDisabled">;
