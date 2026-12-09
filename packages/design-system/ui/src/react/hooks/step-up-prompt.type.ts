/**
 * Stackra file contract:
 * Purpose: `StepUpPrompt`, what `useStepUpPrompt` returns: `prompt()`, which opens the IdentityCheckDialog and answers whether
 *          the person confirmed, and the open state and callbacks to spread on the dialog.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3799 (confirm, then retry).
 */
import type { IdentityCheckDialogContractProps } from "#contracts/types/identity-check-dialog-contract-props.type";

/** A IdentityCheckDialog driven by a promise. */
export interface StepUpPrompt {
  /**
   * Opens the dialog; resolves true once the person is confirmed and false when they give up. It is the `confirm` of
   * `retryAfterStepUp`. An earlier prompt still waiting resolves false.
   */
  readonly prompt: () => Promise<boolean>;
  /** The open state and callbacks to spread on the IdentityCheckDialog, beside the app's own passkey and code handlers. */
  readonly dialog: Required<
    Pick<IdentityCheckDialogContractProps, "isOpen" | "onOpenChange" | "onConfirmed" | "onCancel">
  >;
}
