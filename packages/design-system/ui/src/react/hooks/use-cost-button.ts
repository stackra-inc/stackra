/**
 * Stackra file contract:
 * Purpose: `useCostButton(options)`, the confirm-by-cost flow both CostButtons draw: the confirmation the cost picks
 *          (`confirmationOf`), the dialog that asks and its props (the hold for `irreversible`, the reason when one is
 *          asked, the caller's words for `people` and `money`), the step-up once the person has confirmed, the work,
 *          and the Undo toast once a `reversible` action has run.
 * Boundary: internal, in the shared React layer: the web and native CostButton import it by path and draw what it
 *           returns with their own parts. It throws when a step-up is required and no `StepUpProvider` is above it,
 *           so a sensitive action never runs because the provider is missing. A refused step-up or a rejected promise
 *           keeps a dialog open; a rejection with no dialog is the app's to report from `onAction`.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (the shared React layer); ADR 0302 (decision 3: the same behaviour on both
 *          runtimes); STA-3049 (confirm by cost, owner approval 2026-12-08).
 */
import { useState } from "react";

import { CONFIRM_KEYS } from "#core/constants/confirm-keys.constant";
import { confirmationOf } from "#core/functions/confirmation-of.function";
import { isThenable } from "#core/functions/is-thenable.function";
import type { CostButtonFlow } from "#react/hooks/cost-button-flow.type";
import type { CostButtonFlowOptions } from "#react/hooks/cost-button-flow-options.type";
import type { CostDialog } from "#react/hooks/cost-dialog.type";
import { useStepUp } from "#react/hooks/use-step-up";
import { useUiText } from "#react/hooks/use-ui-text";

/**
 * The confirm-by-cost flow of one action.
 * @example
 * const flow = useCostButton({ cost, verb, onAction, undo, confirm, showUndo: toast.undo });
 * <Button onPress={flow.press}>{verb}</Button>;
 */
export function useCostButton({
  cost,
  verb,
  onAction,
  reason,
  isStepUpRequired = false,
  undo,
  confirm,
  isLoading = false,
  variant,
  showUndo,
}: CostButtonFlowOptions): CostButtonFlow {
  const t = useUiText();
  const stepUp = useStepUp();
  const [isAsking, setAsking] = useState(false);
  const [isRunning, setRunning] = useState(false);
  if (isStepUpRequired && stepUp === undefined)
    throw new Error("CostButton: isStepUpRequired needs a StepUpProvider above it");
  const confirmation = confirmationOf(cost, { asksReason: reason !== undefined });

  const offerUndo = () => {
    if (undo === undefined) return;
    const { message, ...options } = undo;
    showUndo(message, options);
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

  const isDanger = variant === "danger" || variant === "danger-soft" || cost === "irreversible";
  const tone = isDanger ? "danger" : "default";
  const asking = {
    isOpen: isAsking,
    onOpenChange: setAsking,
    cancelLabel: confirm?.cancelLabel ?? t(CONFIRM_KEYS.ui.confirm.cancel),
  };
  const typedName = confirm?.name;
  let dialog: CostDialog | undefined;
  if (cost === "irreversible" && confirm !== undefined && typedName !== undefined)
    dialog = {
      kind: "hold",
      props: {
        ...asking,
        title: confirm.title,
        description: confirm.description,
        name: typedName,
        confirmLabel: confirm.confirmLabel ?? verb,
        reason,
        onConfirm: run,
      },
    };
  else if (confirmation === "dialog" && reason !== undefined)
    dialog = {
      kind: "reason",
      props: {
        ...asking,
        tone,
        title: confirm?.title ?? t(CONFIRM_KEYS.ui.confirm.question, { action: verb }),
        description: confirm?.description,
        confirmLabel: confirm?.confirmLabel ?? verb,
        reason,
        onConfirm: run,
      },
    };
  else if (confirmation === "dialog" && confirm !== undefined)
    dialog = {
      kind: "alert",
      props: {
        ...asking,
        tone,
        title: confirm.title,
        description: confirm.description,
        confirmLabel: confirm.confirmLabel ?? verb,
        onConfirm: () => run(undefined),
      },
    };

  return {
    confirmation,
    isBusy: isLoading || isRunning,
    runConfirmed: () => run(undefined),
    press: () => {
      if (dialog !== undefined) {
        setAsking(true);
        return;
      }
      // With no dialog to wait on it, a failure is the app's to report from `onAction`, so it ends here.
      const result = run(undefined);
      if (isThenable(result)) result.then(undefined, () => undefined);
    },
    dialog,
  };
}
