/**
 * Stackra file contract:
 * Purpose: the web `HoldConfirmDialog` on HeroUI v3's AlertDialog: the confirmation of an action that cannot be undone.
 *          It names the thing, says what is lost, and asks for the name to be typed; the match unlocks a danger
 *          button, which the person presses and holds while it fills from the start edge, for `holdDuration`
 *          (1.5 seconds by default). Letting go early empties it and runs nothing. A line under the field says what
 *          to do next, read out as it changes. With `reason` it also asks why, before the hold can start.
 * Boundary: built like the house AlertDialog (danger icon, level-2 title, focus on cancel, Escape refuses, no
 *           press-outside dismissal by default). The hold is React Aria's press: a pointer held down, or Space or Enter
 *           held on the button, so the keyboard holds it too. The fill is progress, drawn by a CSS width transition
 *           over the same time, so it shows under reduced motion as well; it grows from the inline start in either
 *           direction. While the confirmed work runs (`isLoading`, or a promise `onConfirm` returned) the hold button
 *           is busy and nothing closes the dialog. Every opening starts with empty fields. The open, busy and field
 *           state is the shared `useConfirmDialog` and `useConfirmAnswer`, the same on native.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); STA-3049 (type the name and hold, owner approval 2026-12-08); WAI-ARIA
 *          `alertdialog`; WCAG 2.2 SC 2.1.1, 2.5.1, 3.3.4 and 4.1.3.
 */
import { AlertDialog as HeroAlertDialog } from "@heroui/react";
import { useId, type ReactElement } from "react";

import { CONFIRM_KEYS } from "#core/constants/confirm-keys.constant";
import { FEEDBACK_BY_TONE } from "#core/constants/feedback-by-tone.constant";
import { HOLD_TO_CONFIRM_DURATION } from "#core/constants/hold-to-confirm-duration.constant";
import { Button } from "#react/button/button";
import { useConfirmAnswer } from "#react/hooks/use-confirm-answer";
import { useConfirmDialog } from "#react/hooks/use-confirm-dialog";
import { useHoldPress } from "#react/hooks/use-hold-press";
import { useUiText } from "#react/hooks/use-ui-text";
import { ReasonField } from "#react/reason-dialog/reason-field";
import { SlotIcon } from "#react/slot-icon/slot-icon";
import { TextField } from "#react/text-field/text-field";
import type { HoldConfirmDialogProps } from "#react/hold-confirm-dialog/hold-confirm-dialog.props";

/** The hold dialog's words. */
const K = CONFIRM_KEYS.ui;

/** Asks for the name, then a hold, before an action that cannot be undone. */
export function HoldConfirmDialog({
  title,
  description,
  children,
  name,
  nameLabel,
  confirmLabel,
  cancelLabel,
  holdDuration = HOLD_TO_CONFIRM_DURATION,
  reason,
  isLoading,
  isOpen,
  defaultOpen,
  onOpenChange,
  isDismissable = false,
  isKeyboardDismissDisabled = false,
  onConfirm,
  onCancel,
  ...rest
}: HoldConfirmDialogProps): ReactElement {
  const t = useUiText();
  const descriptionId = useId();
  const statusId = useId();
  const dialog = useConfirmDialog({ isOpen, defaultOpen, onOpenChange, isLoading, onCancel });
  const answer = useConfirmAnswer({
    isShown: dialog.isShown,
    name,
    nameLabel,
    asksReason: reason !== undefined,
    reason,
  });
  const hold = useHoldPress({
    duration: holdDuration,
    isEnabled: answer.isUnlocked && !dialog.isBusy,
    onComplete: () =>
      dialog.settle(onConfirm?.(reason === undefined ? undefined : answer.reasonText)),
  });
  // A reason that fails its rule is shown before the hold can start, so nobody holds for nothing.
  const startHold = () => {
    if (answer.check()) hold.start();
  };

  return (
    <HeroAlertDialog
      isOpen={dialog.isShown}
      onOpenChange={(next) => (next ? dialog.setIsShown(true) : dialog.cancel())}
    >
      <HeroAlertDialog.Backdrop
        isDismissable={isDismissable}
        isKeyboardDismissDisabled={isKeyboardDismissDisabled}
      >
        <HeroAlertDialog.Container>
          <HeroAlertDialog.Dialog
            {...(description == null ? {} : { "aria-describedby": descriptionId })}
            {...rest}
          >
            <HeroAlertDialog.Header>
              <HeroAlertDialog.Icon status="danger">
                <SlotIcon icon={FEEDBACK_BY_TONE.danger.icon} />
              </HeroAlertDialog.Icon>
              <HeroAlertDialog.Heading level={2}>{title}</HeroAlertDialog.Heading>
            </HeroAlertDialog.Header>
            <HeroAlertDialog.Body className="flex flex-col gap-3">
              {description == null ? null : <div id={descriptionId}>{description}</div>}
              {children}
              {answer.nameField === undefined ? null : (
                <TextField ai={false} autoComplete="off" {...answer.nameField} />
              )}
              <p id={statusId} aria-live="polite" className="text-sm text-muted">
                {t(
                  answer.isUnlocked ? K.hold_confirm_dialog.unlocked : K.hold_confirm_dialog.locked,
                )}
              </p>
              {reason === undefined ? null : <ReasonField {...answer.reasonField} />}
            </HeroAlertDialog.Body>
            <HeroAlertDialog.Footer>
              <Button
                variant="secondary"
                // oxlint-disable-next-line jsx-a11y/no-autofocus -- reason: an alert dialog focuses its least destructive action (WAI-ARIA alertdialog)
                autoFocus
                isDisabled={dialog.isBusy}
                onPress={dialog.cancel}
              >
                {cancelLabel ?? t(K.confirm.cancel)}
              </Button>
              <Button
                variant="danger"
                isDisabled={!answer.isUnlocked}
                isLoading={dialog.isBusy}
                aria-describedby={statusId}
                data-holding={hold.isHolding ? "true" : undefined}
                className="relative overflow-hidden"
                onPressStart={startHold}
                onPressEnd={hold.stop}
              >
                <span
                  aria-hidden="true"
                  data-slot="hold-confirm-fill"
                  className="pointer-events-none absolute inset-y-0 start-0 bg-danger-foreground/25 transition-[width] ease-linear"
                  style={{
                    width: hold.isHolding ? "100%" : "0%",
                    transitionDuration: hold.isHolding ? `${holdDuration}ms` : "0ms",
                  }}
                />
                <span className="relative">{confirmLabel}</span>
              </Button>
            </HeroAlertDialog.Footer>
          </HeroAlertDialog.Dialog>
        </HeroAlertDialog.Container>
      </HeroAlertDialog.Backdrop>
    </HeroAlertDialog>
  );
}
