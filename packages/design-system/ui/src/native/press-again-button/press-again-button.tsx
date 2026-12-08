/**
 * Stackra file contract:
 * Purpose: the native `PressAgainButton`: the house Button, whose first press arms it and whose second press within
 *          `timeout` (four seconds by default) runs `onConfirm`. While armed its label says what the second press does
 *          ("Press again to confirm", or the caller's `armedLabel`), and VoiceOver and TalkBack are told so when it
 *          arms; it disarms when the time runs out.
 * Boundary: composes the house Button, so the press plays its haptic. A confirm that returns a promise keeps the button
 *           busy and refusing presses until it settles; a rejection is the app's to report. Native has no focus to
 *           leave and no Escape, so only the clock disarms it. It is the confirmation of the `unsaved` cost on a button.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); STA-3049 (press again within four seconds, owner approval 2026-12-08);
 *          WCAG 2.2 SC 3.3.4 and 4.1.3.
 */
import { useState, type ReactElement } from "react";
import { AccessibilityInfo } from "react-native";

import { CONFIRM_KEYS } from "#core/constants/confirm-keys.constant";
import { PRESS_AGAIN_TIMEOUT } from "#core/constants/press-again-timeout.constant";
import { isThenable } from "#core/functions/is-thenable.function";
import { usePressAgain } from "#react/hooks/use-press-again";
import { useUiText } from "#react/hooks/use-ui-text";
import { Button } from "#native/button/button";
import type { PressAgainButtonProps } from "#native/press-again-button/press-again-button.props";

/** A button that asks to be pressed a second time before it acts. */
export function PressAgainButton({
  children,
  armedLabel,
  timeout = PRESS_AGAIN_TIMEOUT,
  onConfirm,
  isLoading = false,
  ...rest
}: PressAgainButtonProps): ReactElement {
  const t = useUiText();
  const { isArmed, arm, disarm } = usePressAgain(timeout);
  const [isRunning, setRunning] = useState(false);
  const armed = armedLabel ?? t(CONFIRM_KEYS.ui.press_again_button.armed);

  const press = () => {
    if (!isArmed) {
      arm();
      AccessibilityInfo.announceForAccessibility(armed);
      return;
    }
    disarm();
    const result = onConfirm?.();
    if (!isThenable(result)) return;
    setRunning(true);
    const settle = () => setRunning(false);
    result.then(settle, settle);
  };

  return (
    <Button {...rest} isLoading={isLoading || isRunning} onPress={press}>
      {isArmed ? armed : children}
    </Button>
  );
}
