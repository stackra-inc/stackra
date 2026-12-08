/**
 * Stackra file contract:
 * Purpose: `IdentityCheckDialogContractProps`, the props every runtime's `IdentityCheckDialog` takes: its open state, what the
 *          person is about to do, how they prove it is them (a passkey, an emailed code, or both), where the code went
 *          and its length, and what happens once they are confirmed or give up.
 * Boundary: types only; the passkey ceremony, sending and checking the code are the app's (its identity service).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: one API on web and native); STA-3799 (IdentityCheckDialog).
 */
import type { ReactNode } from "react";

import type { OpenStateContractProps } from "#contracts/types/open-state-contract-props.type";

/** Props shared by the web and native `IdentityCheckDialog`. */
export interface IdentityCheckDialogContractProps extends OpenStateContractProps {
  /** What the person is about to do, under the title: "Refund SAR 420 to the card ending 4242.". */
  readonly description?: ReactNode;
  /** Runs the passkey ceremony; true when it proved the person. Given, the dialog offers the passkey first. */
  readonly onPasskey?: (() => Promise<boolean> | boolean) | undefined;
  /** Sends a code to the person's email; given with `onVerifyCode`, the dialog offers the code. */
  readonly onSendCode?: (() => unknown) | undefined;
  /** Checks a typed code; true when it matches. */
  readonly onVerifyCode?: ((code: string) => Promise<boolean> | boolean) | undefined;
  /** Where the code went, masked by the app: "s•••@example.com". Left out, the dialog says only that it was sent. */
  readonly codeDestination?: string | undefined;
  /** How many characters the code has. Defaults to 6. */
  readonly codeLength?: number | undefined;
  /** Called once the person has proved it is them; the dialog then closes. */
  readonly onConfirmed?: (() => void) | undefined;
  /** Called when the person gives up: the cancel button, Escape or the Android back button. */
  readonly onCancel?: (() => void) | undefined;
}
