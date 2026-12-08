/**
 * Stackra file contract:
 * Purpose: `useConfirmDialog(options)`, the open, busy and close rules every confirm dialog keeps on web and native
 *          (AlertDialog, HoldConfirmDialog): controlled or not, a refusal that waits while the confirmed work runs,
 *          and `settle(answer)` for what the confirm returned: `false` keeps the dialog open, a promise keeps it open
 *          and busy until it resolves (it closes) or rejects (it stays, so the person can try again or cancel), and
 *          anything else closes it.
 * Boundary: internal, in the shared React layer: the web and native dialogs import it by path. State only; each
 *           runtime draws the dialog and hands this open state to its overlay as controlled, so one rule closes it
 *           whoever asked: its buttons, Escape, the back button or a press outside.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (the shared React layer); ADR 0302 (decision 3: the same behaviour on both
 *          runtimes); STA-3049 (confirm by cost).
 */
import { useState } from "react";

import { isThenable } from "#core/functions/is-thenable.function";
import type { ConfirmDialogOptions } from "#react/hooks/confirm-dialog-options.type";
import type { ConfirmDialogState } from "#react/hooks/confirm-dialog-state.type";

/**
 * Keeps a confirm dialog's open and busy state.
 * @example
 * const dialog = useConfirmDialog({ isOpen, onOpenChange, isLoading, onCancel });
 * <Button onPress={() => dialog.settle(onConfirm?.())}>{confirmLabel}</Button>;
 */
export function useConfirmDialog({
  isOpen,
  defaultOpen = false,
  onOpenChange,
  isLoading = false,
  onCancel,
}: ConfirmDialogOptions): ConfirmDialogState {
  const [ownIsOpen, setOwnIsOpen] = useState(defaultOpen);
  const [isRunning, setRunning] = useState(false);
  const isBusy = isLoading || isRunning;

  const setIsShown = (next: boolean) => {
    if (isOpen === undefined) setOwnIsOpen(next);
    onOpenChange?.(next);
  };
  return {
    isShown: isOpen ?? ownIsOpen,
    isBusy,
    setIsShown,
    // While the confirmed work runs, no way out closes the dialog: the work's answer does.
    cancel: () => {
      if (isBusy) return;
      onCancel?.();
      setIsShown(false);
    },
    settle: (answer) => {
      if (answer === false) return;
      if (!isThenable(answer)) {
        setIsShown(false);
        return;
      }
      setRunning(true);
      answer.then(
        () => {
          setRunning(false);
          setIsShown(false);
        },
        // A refused confirm stays open, so the person can try again or cancel.
        () => setRunning(false),
      );
    },
  };
}
