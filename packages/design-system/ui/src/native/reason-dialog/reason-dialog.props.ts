/**
 * Stackra file contract:
 * Purpose: `ReasonDialogProps`, the props of the native `ReasonDialog` in `reason-dialog.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3049.
 */
import type { ReasonDialogContractProps } from "#contracts/types/reason-dialog-contract-props.type";
import type { AlertDialogProps } from "#native/alert-dialog/alert-dialog.props";

/**
 * Props of the native ReasonDialog: the shared contract plus the native AlertDialog's own content props, passed
 * through (`className`, `style`).
 */
export type ReasonDialogProps = ReasonDialogContractProps &
  Omit<AlertDialogProps, keyof ReasonDialogContractProps | "isConfirmDisabled">;
