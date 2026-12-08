/**
 * Stackra file contract:
 * Purpose: the native `InlineConfirm`: a short question asked inside the overlay that owns the work (a drawer's bottom
 *          sheet, a modal), over its content: a dimmed layer that takes the touches, and a panel announced as an
 *          `alertdialog` with the question as its heading, an optional line under it, a cancel and a confirm button.
 *          The Android back button cancels the question, as Escape does on web, and goes no further.
 * Boundary: render it as the last child of the overlay, which it covers (`absolute inset-0`); the last child is drawn
 *           on top. VoiceOver stays in the panel (`accessibilityViewIsModal`) and is told the question when it appears.
 *           While the confirmed work runs (`isLoading`, or a promise `onConfirm` returned) the confirm button is busy
 *           and nothing cancels; the app closes the question (`isOpen`). Tokens only, logical sides.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); STA-3049 (a confirm inside the drawer, owner approval 2026-12-08);
 *          WAI-ARIA `alertdialog`; WCAG 2.2 SC 2.1.2 and 3.3.4.
 */
import { useEffect, useRef, useState, type ReactElement } from "react";
import { AccessibilityInfo, BackHandler, View } from "react-native";

import { CONFIRM_KEYS } from "#core/constants/confirm-keys.constant";
import { isThenable } from "#core/functions/is-thenable.function";
import { useUiText } from "#react/hooks/use-ui-text";
import { Button } from "#native/button/button";
import { Heading } from "#native/heading/heading";
import { Text } from "#native/text/text";
import type { InlineConfirmProps } from "#native/inline-confirm/inline-confirm.props";

/** Asks inside the overlay that owns the question; draws nothing while closed. */
export function InlineConfirm({ isOpen, ...rest }: InlineConfirmProps): ReactElement | null {
  // Mounted only while open, so the back button it takes belongs to one asking.
  return isOpen ? <InlineConfirmPanel {...rest} /> : null;
}

/** The question while it shows. */
function InlineConfirmPanel({
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = "danger",
  isLoading = false,
  onConfirm,
  onCancel,
  className,
}: Omit<InlineConfirmProps, "isOpen">): ReactElement {
  const t = useUiText();
  const [isRunning, setRunning] = useState(false);
  const isBusy = isLoading || isRunning;

  const cancel = () => {
    if (isBusy) return;
    onCancel?.();
  };
  const confirm = () => {
    const result = onConfirm?.();
    if (!isThenable(result)) return;
    setRunning(true);
    const settle = () => setRunning(false);
    result.then(settle, settle);
  };

  // The back button is the phone's Escape: it answers this question, never the overlay under it. React Native calls the
  // handler registered last first, and this one registers after the overlay's own.
  const latestCancel = useRef(cancel);
  useEffect(() => {
    latestCancel.current = cancel;
  });
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      latestCancel.current();
      return true;
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (typeof title === "string") AccessibilityInfo.announceForAccessibility(title);
  }, [title]);

  return (
    <View className="absolute inset-0 items-center justify-end bg-background/75 p-4">
      <View
        role="alertdialog"
        accessibilityViewIsModal
        className={[
          "w-full max-w-sm gap-3 rounded-[var(--radius-container)] border border-separator bg-overlay p-4 shadow-overlay",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <Heading level={2} type="h5">
          {title}
        </Heading>
        {description == null ? null : typeof description === "string" ? (
          <Text tone="muted">{description}</Text>
        ) : (
          description
        )}
        <View className="flex-row flex-wrap justify-end gap-2">
          <Button variant="secondary" isDisabled={isBusy} onPress={cancel}>
            {cancelLabel ?? t(CONFIRM_KEYS.ui.confirm.cancel)}
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            isLoading={isBusy}
            onPress={confirm}
          >
            {confirmLabel}
          </Button>
        </View>
      </View>
    </View>
  );
}
