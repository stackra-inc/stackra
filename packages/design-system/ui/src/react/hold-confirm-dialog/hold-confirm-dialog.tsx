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
 *           is busy and nothing closes the dialog. Every opening starts with empty fields.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); STA-3049 (type the name and hold, owner approval 2026-12-08); WAI-ARIA
 *          `alertdialog`; WCAG 2.2 SC 2.1.1, 2.5.1, 3.3.4 and 4.1.3.
 */
import { AlertDialog as HeroAlertDialog } from "@heroui/react";
import { useId, useState, type ReactElement } from "react";

import type { ReasonProblem } from "#contracts/types/reason-problem.type";
import { CONFIRM_KEYS } from "#core/constants/confirm-keys.constant";
import { FEEDBACK_BY_TONE } from "#core/constants/feedback-by-tone.constant";
import { HOLD_TO_CONFIRM_DURATION } from "#core/constants/hold-to-confirm-duration.constant";
import { isThenable } from "#core/functions/is-thenable.function";
import { reasonProblemOf } from "#core/functions/reason-problem-of.function";
import { typedNameMatches } from "#core/functions/typed-name-matches.function";
import { Button } from "#react/button/button";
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
  isLoading = false,
  isOpen,
  defaultOpen = false,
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
  const [ownIsOpen, setOwnIsOpen] = useState(defaultOpen);
  const [typed, setTyped] = useState("");
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<ReasonProblem | undefined>(undefined);
  const [isRunning, setRunning] = useState(false);
  const isShown = isOpen ?? ownIsOpen;
  const isBusy = isLoading || isRunning;
  const isUnlocked = typedNameMatches(typed, name);

  // Each opening starts empty, adjusted while rendering so no stale name shows for a frame.
  const [wasShown, setWasShown] = useState(isShown);
  if (wasShown !== isShown) {
    setWasShown(isShown);
    if (isShown) {
      setTyped("");
      setText("");
      setProblem(undefined);
    }
  }

  const setIsShown = (next: boolean) => {
    if (isOpen === undefined) setOwnIsOpen(next);
    onOpenChange?.(next);
  };
  const cancel = () => {
    if (isBusy) return;
    onCancel?.();
    setIsShown(false);
  };
  const confirm = () => {
    const result = onConfirm?.(reason === undefined ? undefined : text.trim());
    if (!isThenable(result)) {
      setIsShown(false);
      return;
    }
    setRunning(true);
    result.then(
      () => {
        setRunning(false);
        setIsShown(false);
      },
      // A refused confirm stays open, so the person can try again or cancel.
      () => setRunning(false),
    );
  };
  const hold = useHoldPress({
    duration: holdDuration,
    isEnabled: isUnlocked && !isBusy,
    onComplete: confirm,
  });
  // A reason that fails its rule is shown before the hold can start, so nobody holds for nothing.
  const startHold = () => {
    const found = reason === undefined ? undefined : reasonProblemOf(text, reason);
    if (found !== undefined) {
      setProblem(found);
      return;
    }
    hold.start();
  };

  return (
    <HeroAlertDialog isOpen={isShown} onOpenChange={(next) => (next ? setIsShown(true) : cancel())}>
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
              <TextField
                ai={false}
                autoComplete="off"
                label={nameLabel ?? t(K.hold_confirm_dialog.name_label, { name })}
                value={typed}
                onChange={setTyped}
              />
              <p id={statusId} aria-live="polite" className="text-sm text-muted">
                {t(isUnlocked ? K.hold_confirm_dialog.unlocked : K.hold_confirm_dialog.locked)}
              </p>
              {reason === undefined ? null : (
                <ReasonField
                  rule={reason}
                  value={text}
                  problem={problem}
                  onChange={(next) => {
                    setText(next);
                    setProblem(undefined);
                  }}
                />
              )}
            </HeroAlertDialog.Body>
            <HeroAlertDialog.Footer>
              <Button
                variant="secondary"
                // oxlint-disable-next-line jsx-a11y/no-autofocus -- reason: an alert dialog focuses its least destructive action (WAI-ARIA alertdialog)
                autoFocus
                isDisabled={isBusy}
                onPress={cancel}
              >
                {cancelLabel ?? t(K.confirm.cancel)}
              </Button>
              <Button
                variant="danger"
                isDisabled={!isUnlocked}
                isLoading={isBusy}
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
