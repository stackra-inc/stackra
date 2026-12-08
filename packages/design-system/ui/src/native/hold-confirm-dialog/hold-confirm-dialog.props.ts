/**
 * Stackra file contract:
 * Purpose: `HoldConfirmDialogProps`, the props of the native `HoldConfirmDialog` in `hold-confirm-dialog.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3049.
 */
import type { DialogContentProps } from "heroui-native";

import type { HoldConfirmDialogContractProps } from "#contracts/types/hold-confirm-dialog-contract-props.type";

/**
 * Props of the native HoldConfirmDialog: the shared contract plus the props of HeroUI Native's dialog content, passed
 * through (`className`, `style`). The role is fixed at `alertdialog`, the swipe is the dismissal rules' to decide, and
 * the children are the contract's, so the type refuses them.
 */
export type HoldConfirmDialogProps = HoldConfirmDialogContractProps &
  Omit<
    DialogContentProps,
    keyof HoldConfirmDialogContractProps | "children" | "role" | "isSwipeable" | "background"
  >;
