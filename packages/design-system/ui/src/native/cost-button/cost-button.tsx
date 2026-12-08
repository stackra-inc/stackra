/**
 * Stackra file contract:
 * Purpose: the native `CostButton`: the house Button for one action that declares what a mistake would cost, and
 *          runs the confirmation the cost picks (`confirmationOf`), as on web: `free` runs at once; `reversible` runs,
 *          then shows a toast with Undo; `unsaved` is a PressAgainButton; `people` and `money` ask in an AlertDialog
 *          with the caller's words (who is reached, the amount); `irreversible` asks in a HoldConfirmDialog (type the
 *          name, then hold). `reason` asks why first, in a ReasonDialog (in the hold dialog for `irreversible`), and
 *          the reason reaches `onAction`. With `isStepUpRequired` the person proves who they are, through the nearest
 *          `StepUpProvider`, once they have confirmed and before the work runs.
 * Boundary: composes the native Button, PressAgainButton, AlertDialog, ReasonDialog, HoldConfirmDialog and
 *           `toast.undo` (a `ToastProvider` must be mounted for Undo). While the work runs the button, or the dialog
 *           that asked, is busy; a refused step-up or a rejected promise keeps a dialog open, and a rejection without
 *           a dialog is the app's to report from `onAction`. It throws when a step-up is required and no
 *           `StepUpProvider` is above it. An `irreversible` button is drawn in the danger variant unless the caller
 *           picks one. The flow is the shared `useCostButton`, as on web; this file draws it with the native parts.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); STA-3049 (confirm by cost, owner approval 2026-12-08); WCAG 2.2 SC 2.2.1,
 *          3.3.4 and 4.1.3.
 */
import type { ReactElement } from "react";

import { useCostButton } from "#react/hooks/use-cost-button";
import { AlertDialog } from "#native/alert-dialog/alert-dialog";
import { Button } from "#native/button/button";
import { HoldConfirmDialog } from "#native/hold-confirm-dialog/hold-confirm-dialog";
import { PressAgainButton } from "#native/press-again-button/press-again-button";
import { ReasonDialog } from "#native/reason-dialog/reason-dialog";
import { toast } from "#native/toast/toast";
import type { CostButtonProps } from "#native/cost-button/cost-button.props";

/** A button whose action is confirmed as its cost asks. */
export function CostButton(props: CostButtonProps): ReactElement {
  const {
    cost,
    children: verb,
    onAction,
    reason,
    isStepUpRequired,
    undo,
    armedLabel,
    confirm,
    isLoading,
    variant,
    ...button
  } = props;
  const flow = useCostButton({
    cost,
    verb,
    onAction,
    reason,
    isStepUpRequired,
    undo,
    confirm,
    isLoading,
    variant,
    showUndo: toast.undo,
  });

  if (flow.confirmation === "press-again")
    return (
      <PressAgainButton
        {...button}
        variant={variant}
        armedLabel={armedLabel}
        isLoading={flow.isBusy}
        onConfirm={flow.runConfirmed}
      >
        {verb}
      </PressAgainButton>
    );
  return (
    <>
      <Button
        {...button}
        variant={variant ?? (cost === "irreversible" ? "danger" : undefined)}
        isLoading={flow.isBusy}
        onPress={flow.press}
      >
        {verb}
      </Button>
      {flow.dialog?.kind === "hold" ? <HoldConfirmDialog {...flow.dialog.props} /> : null}
      {flow.dialog?.kind === "reason" ? <ReasonDialog {...flow.dialog.props} /> : null}
      {flow.dialog?.kind === "alert" ? <AlertDialog {...flow.dialog.props} /> : null}
    </>
  );
}
