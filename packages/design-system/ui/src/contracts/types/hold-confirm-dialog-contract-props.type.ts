/**
 * Stackra file contract:
 * Purpose: the props every runtime's `HoldConfirmDialog` takes: the confirmation of an action that cannot be undone.
 *          The person types the name of the thing, which unlocks a danger button, then presses and holds it while it
 *          fills from the start edge; letting go early empties it and nothing runs. With `reason`, it also asks why.
 * Boundary: types only. The name match forgives case, spaces and Unicode form, and an empty name never matches
 *           (`typedNameMatches`). The dialog is always in the danger tone. Holding Space or Enter holds it on web; a
 *           screen reader's double-tap and hold holds it on native.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3049 (confirm by cost, owner approval 2026-12-08); WAI-ARIA
 *          `alertdialog`; WCAG 2.2 SC 2.1.1, 2.5.1 and 3.3.4.
 */
import type { ReactNode } from "react";

import type { OverlayContractProps } from "#contracts/types/overlay-contract-props.type";
import type { ReasonRule } from "#contracts/types/reason-rule.type";

/** Props shared by the web and native `HoldConfirmDialog`. */
export interface HoldConfirmDialogContractProps extends OverlayContractProps {
  /** The question, naming the thing: "Delete the project Acme?". It names the dialog. */
  readonly title: ReactNode;
  /** What is lost, read out with the dialog: "Its orders and invoices are deleted for good.". */
  readonly description?: ReactNode;
  /** Anything more the decision needs, shown above the fields. */
  readonly children?: ReactNode;
  /** The name the person must type: the thing's name, or the count of a selection. */
  readonly name: string;
  /** The label of the name field. Defaults to the catalogue's `Type "{name}" to confirm`. */
  readonly nameLabel?: string | undefined;
  /** The words on the hold button, the verb again: "Delete project". */
  readonly confirmLabel: string;
  /** The cancel button's words. Defaults to the catalogue's "Cancel". It takes focus first. */
  readonly cancelLabel?: string | undefined;
  /** How long the button is held, in milliseconds. Defaults to 1500. */
  readonly holdDuration?: number | undefined;
  /** Asks why as well, with the reason handed to `onConfirm`; left out, no reason is asked. */
  readonly reason?: ReasonRule | undefined;
  /** True while the confirmed work runs: the hold button shows it is busy, and nothing closes the dialog. */
  readonly isLoading?: boolean | undefined;
  /**
   * Called once the hold completes, with the reason when one was asked. Return a promise to keep the dialog open and
   * busy until it settles: it closes when the promise resolves and stays open when it rejects. Returning `false` keeps
   * it open, as in the AlertDialog.
   */
  readonly onConfirm?: ((reason: string | undefined) => unknown) | undefined;
  /** Called when the person refuses: the cancel button, Escape or the Android back button. */
  readonly onCancel?: (() => void) | undefined;
}
