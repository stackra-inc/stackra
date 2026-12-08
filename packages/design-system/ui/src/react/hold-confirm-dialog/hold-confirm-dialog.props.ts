/**
 * Stackra file contract:
 * Purpose: `HoldConfirmDialogProps`, the props of the web `HoldConfirmDialog` in `hold-confirm-dialog.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3049.
 */
import type { AlertDialogDialogProps } from "@heroui/react";

import type { HoldConfirmDialogContractProps } from "#contracts/types/hold-confirm-dialog-contract-props.type";

/**
 * Props of the web HoldConfirmDialog: the shared contract plus React Aria's dialog props, passed to the dialog element
 * (`className`, `id`, `data-*`). Its role is `alertdialog` and its children are the contract's, so the type refuses
 * both.
 */
export type HoldConfirmDialogProps = HoldConfirmDialogContractProps &
  Omit<AlertDialogDialogProps, keyof HoldConfirmDialogContractProps | "children" | "role">;
