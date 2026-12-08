/**
 * Stackra file contract:
 * Purpose: the native `HoldConfirmDialog`, on HeroUI Native's Dialog like the native AlertDialog: the confirmation of
 *          an action that cannot be undone. It names the thing, says what is lost, and asks for the name to be typed;
 *          the match unlocks a danger button, which the person presses and holds while it fills from the start edge,
 *          for `holdDuration` (1.5 seconds by default). Letting go early empties it and runs nothing. A line under the
 *          field says what to do next, and VoiceOver and TalkBack are told when the button unlocks. With `reason` it
 *          also asks why, before the hold can start.
 * Boundary: built on the free Dialog, Button, TextField and Text. The hold is the pressable's press in and press out; a
 *           screen reader's double-tap and hold holds it, and its hint says so. The fill is a Reanimated width over the
 *           same time on the button's background layer; it is progress, so it is drawn under Reduce Motion as well.
 *           The back button refuses the question unless `isKeyboardDismissDisabled` is set, and a press outside
 *           only when `isDismissable`, as in the AlertDialog. While the confirmed work runs (`isLoading`, or a promise
 *           `onConfirm` returned) the hold button is busy and nothing closes the dialog. Every opening starts empty.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3, adapted forms); STA-3049 (type the name and hold, owner approval
 *          2026-12-08); WAI-ARIA `alertdialog`; WCAG 2.2 SC 2.5.1, 3.3.4 and 4.1.3.
 */
import { Dialog, useThemeColor } from "heroui-native";
import { LucideProvider } from "lucide-react-native";
import { useEffect, useState, type ReactElement } from "react";
import { AccessibilityInfo, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import type { ReasonProblem } from "#contracts/types/reason-problem.type";
import { CONFIRM_KEYS } from "#core/constants/confirm-keys.constant";
import { FEEDBACK_BY_TONE } from "#core/constants/feedback-by-tone.constant";
import { HOLD_TO_CONFIRM_DURATION } from "#core/constants/hold-to-confirm-duration.constant";
import { ICON_SIZES } from "#core/constants/icon-sizes.constant";
import { isThenable } from "#core/functions/is-thenable.function";
import { reasonProblemOf } from "#core/functions/reason-problem-of.function";
import { typedNameMatches } from "#core/functions/typed-name-matches.function";
import { useHoldPress } from "#react/hooks/use-hold-press";
import { useUiText } from "#react/hooks/use-ui-text";
import { Button } from "#native/button/button";
import { ReasonField } from "#native/reason-dialog/reason-field";
import { SlotIcon } from "#native/slot-icon/slot-icon";
import { Text } from "#native/text/text";
import { TextField } from "#native/text-field/text-field";
import type { HoldConfirmDialogProps } from "#native/hold-confirm-dialog/hold-confirm-dialog.props";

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
  const background = useThemeColor("danger-soft");
  const foreground = useThemeColor("danger-soft-foreground");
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

  // The button unlocking is news to a screen reader, which reads no live region on iOS.
  const unlocked = t(K.hold_confirm_dialog.unlocked);
  useEffect(() => {
    if (isUnlocked) AccessibilityInfo.announceForAccessibility(unlocked);
  }, [isUnlocked, unlocked]);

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

  // The fill: 0 to 1 over the hold while it is held, back to 0 at once when it is let go.
  const filled = useSharedValue(0);
  useEffect(() => {
    filled.set(
      hold.isHolding ? withTiming(1, { duration: holdDuration, easing: Easing.linear }) : 0,
    );
  }, [hold.isHolding, holdDuration, filled]);
  const fill = useAnimatedStyle(() => ({ width: `${filled.get() * 100}%` as `${number}%` }));

  return (
    // HeroUI's dialog calls `onOpenChange` from the back button only here, as in the AlertDialog.
    <Dialog
      isOpen={isShown}
      onOpenChange={(next) => {
        if (!next && !isKeyboardDismissDisabled) cancel();
      }}
    >
      <Dialog.Portal unstable_accessibilityContainerViewIsModal>
        <Dialog.Overlay isCloseOnPress={false} {...(isDismissable ? { onPress: cancel } : {})} />
        <Dialog.Content
          role="alertdialog"
          isSwipeable={isDismissable && !isKeyboardDismissDisabled}
          {...rest}
        >
          <View
            className="mb-3 size-10 items-center justify-center rounded-[var(--radius-container)]"
            style={{ backgroundColor: background }}
          >
            <LucideProvider size={ICON_SIZES.md} color={foreground}>
              <SlotIcon icon={FEEDBACK_BY_TONE.danger.icon} />
            </LucideProvider>
          </View>
          <View className="mb-5 gap-1.5">
            <Dialog.Title>{title}</Dialog.Title>
            {description == null ? null : <Dialog.Description>{description}</Dialog.Description>}
          </View>
          <View className="mb-5 gap-3">
            {children}
            <TextField
              ai={false}
              autoCapitalize="none"
              autoCorrect={false}
              label={nameLabel ?? t(K.hold_confirm_dialog.name_label, { name })}
              value={typed}
              onChange={setTyped}
            />
            <Text type="small" tone="muted" accessibilityLiveRegion="polite">
              {isUnlocked ? unlocked : t(K.hold_confirm_dialog.locked)}
            </Text>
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
          </View>
          <View className="flex-row justify-end gap-3">
            <Button variant="secondary" isDisabled={isBusy} onPress={cancel}>
              {cancelLabel ?? t(K.confirm.cancel)}
            </Button>
            <Button
              variant="danger"
              isDisabled={!isUnlocked}
              isLoading={isBusy}
              accessibilityHint={t(K.hold_confirm_dialog.hint)}
              className="overflow-hidden"
              background={
                <Animated.View
                  className="absolute inset-y-0 start-0 bg-danger-foreground/25"
                  style={fill}
                />
              }
              onPressIn={startHold}
              onPressOut={hold.stop}
            >
              {confirmLabel}
            </Button>
          </View>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog>
  );
}
