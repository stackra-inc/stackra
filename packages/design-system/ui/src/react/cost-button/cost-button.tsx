/**
 * Stackra file contract:
 * Purpose: the web `CostButton`: the house Button for one action that declares what a mistake would cost, and runs
 *          the confirmation the cost picks (`confirmationOf`): `free` runs at once; `reversible` runs, then shows a
 *          toast with Undo; `unsaved` is a PressAgainButton; `people` and `money` ask in an AlertDialog with the
 *          caller's words (who is reached, the amount); `irreversible` asks in a HoldConfirmDialog (type the name,
 *          then hold). `reason` asks why first, in a ReasonDialog (in the hold dialog for `irreversible`), and the
 *          reason reaches `onAction`. With `isStepUpRequired` the person proves who they are, through the nearest
 *          `StepUpProvider`, once they have confirmed and before the work runs.
 * Boundary: composes Button, PressAgainButton, AlertDialog, ReasonDialog, HoldConfirmDialog and `toast.undo` (a
 *           `ToastProvider` must be mounted for Undo). While the work runs the button, or the dialog that asked, is
 *           busy; a refused step-up or a rejected promise keeps a dialog open, and a rejection without a dialog is the
 *           app's to report from `onAction`. It throws when a step-up is required and no `StepUpProvider` is above
 *           it, so a sensitive action never runs because the provider is missing. An `irreversible` button is drawn
 *           in the danger variant unless the caller picks one.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); STA-3049 (confirm by cost, owner approval 2026-12-08); WCAG 2.2 SC 2.2.1,
 *          3.3.4 and 4.1.3.
 */
import { useState, type ReactElement, type ReactNode } from "react";

import { CONFIRM_KEYS } from "#core/constants/confirm-keys.constant";
import { confirmationOf } from "#core/functions/confirmation-of.function";
import { isThenable } from "#core/functions/is-thenable.function";
import { AlertDialog } from "#react/alert-dialog/alert-dialog";
import { Button } from "#react/button/button";
import { HoldConfirmDialog } from "#react/hold-confirm-dialog/hold-confirm-dialog";
import { useStepUp } from "#react/hooks/use-step-up";
import { useUiText } from "#react/hooks/use-ui-text";
import { PressAgainButton } from "#react/press-again-button/press-again-button";
import { ReasonDialog } from "#react/reason-dialog/reason-dialog";
import { toast } from "#react/toast/toast";
import type { CostButtonProps } from "#react/cost-button/cost-button.props";

/** A button whose action is confirmed as its cost asks. */
export function CostButton(props: CostButtonProps): ReactElement {
  const {
    cost,
    children: verb,
    onAction,
    reason,
    isStepUpRequired = false,
    undo,
    armedLabel,
    confirm: words,
    isLoading = false,
    variant,
    ...button
  } = props;
  const t = useUiText();
  const stepUp = useStepUp();
  const [isAsking, setAsking] = useState(false);
  const [isRunning, setRunning] = useState(false);
  if (isStepUpRequired && stepUp === undefined)
    throw new Error("CostButton: isStepUpRequired needs a StepUpProvider above it");
  const confirmation = confirmationOf(cost, { asksReason: reason !== undefined });
  const isBusy = isLoading || isRunning;

  const offerUndo = () => {
    if (undo === undefined) return;
    const { message, ...options } = undo;
    toast.undo(message, options);
  };

  /**
   * Runs the work once the person has confirmed: the step-up first when one is required, then `onAction`. Work that
   * takes time keeps the button busy and hands back a promise that settles with it, so a dialog can wait on it.
   */
  const run = (given: string | undefined): unknown => {
    const work =
      isStepUpRequired && stepUp !== undefined
        ? Promise.resolve(stepUp()).then((isProven) => {
            if (!isProven) throw new Error("The person did not prove who they are");
            return onAction(given);
          })
        : onAction(given);
    if (!isThenable(work)) {
      offerUndo();
      return work;
    }
    setRunning(true);
    return Promise.resolve(work).then(
      () => {
        setRunning(false);
        offerUndo();
      },
      (error: unknown) => {
        setRunning(false);
        throw error;
      },
    );
  };

  /** Runs with no dialog to wait on it: a failure is the app's to report from `onAction`, so it ends here. */
  const runAtOnce = () => {
    const result = run(undefined);
    if (isThenable(result)) result.then(undefined, () => undefined);
  };

  if (confirmation === "press-again")
    return (
      <PressAgainButton
        {...button}
        variant={variant}
        armedLabel={armedLabel}
        isLoading={isBusy}
        onConfirm={() => run(undefined)}
      >
        {verb}
      </PressAgainButton>
    );

  const isDanger = variant === "danger" || variant === "danger-soft" || cost === "irreversible";
  const cancelLabel = words?.cancelLabel ?? t(CONFIRM_KEYS.ui.confirm.cancel);
  let dialog: ReactNode = null;
  if (props.cost === "irreversible")
    dialog = (
      <HoldConfirmDialog
        isOpen={isAsking}
        onOpenChange={setAsking}
        title={props.confirm.title}
        description={props.confirm.description}
        name={props.confirm.name}
        confirmLabel={props.confirm.confirmLabel ?? verb}
        cancelLabel={cancelLabel}
        reason={reason}
        onConfirm={run}
      />
    );
  else if (confirmation === "dialog" && reason !== undefined)
    dialog = (
      <ReasonDialog
        isOpen={isAsking}
        onOpenChange={setAsking}
        tone={isDanger ? "danger" : "default"}
        title={words?.title ?? t(CONFIRM_KEYS.ui.confirm.question, { action: verb })}
        description={words?.description}
        confirmLabel={words?.confirmLabel ?? verb}
        cancelLabel={cancelLabel}
        reason={reason}
        onConfirm={run}
      />
    );
  else if (confirmation === "dialog" && words !== undefined)
    dialog = (
      <AlertDialog
        isOpen={isAsking}
        onOpenChange={setAsking}
        tone={isDanger ? "danger" : "default"}
        title={words.title}
        description={words.description}
        confirmLabel={words.confirmLabel ?? verb}
        cancelLabel={cancelLabel}
        onConfirm={() => run(undefined)}
      />
    );

  return (
    <>
      <Button
        {...button}
        variant={variant ?? (cost === "irreversible" ? "danger" : undefined)}
        isLoading={isBusy}
        onPress={() => {
          if (dialog === null) runAtOnce();
          else setAsking(true);
        }}
      >
        {verb}
      </Button>
      {dialog}
    </>
  );
}
