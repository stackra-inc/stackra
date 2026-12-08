/**
 * Stackra file contract:
 * Purpose: `ConfirmDialogState`, what `useConfirmDialog` returns: whether the dialog shows and is busy, how to open or
 *          close it, the refusal, and `settle`, which closes it or keeps it open by what the confirm returned.
 * Boundary: types only; internal to the shared React layer, which the web and native confirm dialogs use.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0004 §1; STA-3049.
 */

/** The open, busy and close rules of a confirm dialog. */
export interface ConfirmDialogState {
  /** Whether the dialog shows now. */
  readonly isShown: boolean;
  /** True while confirmed work runs: the caller's `isLoading`, or a promise the confirm returned. */
  readonly isBusy: boolean;
  /** Opens or closes it: its own state when uncontrolled, and `onOpenChange` either way. */
  readonly setIsShown: (next: boolean) => void;
  /** The person refuses: `onCancel`, then it closes, unless confirmed work is still running. */
  readonly cancel: () => void;
  /**
   * Settles the confirm with what it returned: `false` keeps the dialog open; a promise keeps it open and busy, then
   * closes it when it resolves and leaves it open when it rejects; anything else closes it.
   */
  readonly settle: (answer: unknown) => void;
}
