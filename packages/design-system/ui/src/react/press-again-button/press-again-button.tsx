/**
 * Stackra file contract:
 * Purpose: the web `PressAgainButton`: the house Button, whose first press arms it and whose second press within
 *          `timeout` (four seconds by default) runs `onConfirm`. While armed its label says what the second press does
 *          ("Press again to confirm", or the caller's `armedLabel`) and a polite live region says it too; it disarms
 *          when the time runs out, when focus leaves it, or on Escape.
 * Boundary: composes the house Button; the look is HeroUI's. A confirm that returns a promise keeps the button busy
 *           (`isLoading`) and refusing presses until it settles; a rejection is the app's to report. Escape on an armed
 *           button disarms it and goes no further; any other key, and Escape while not armed, goes on to what holds
 *           the button (a dialog's own Escape). It is the confirmation of the `unsaved` cost on a button.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); STA-3049 (press again within four seconds, owner approval 2026-12-08);
 *          WCAG 2.2 SC 2.1.1, 3.3.4 and 4.1.3.
 */
import { useState, type ReactElement } from "react";
import { VisuallyHidden } from "react-aria-components";

import { CONFIRM_KEYS } from "#core/constants/confirm-keys.constant";
import { PRESS_AGAIN_TIMEOUT } from "#core/constants/press-again-timeout.constant";
import { isThenable } from "#core/functions/is-thenable.function";
import { Button } from "#react/button/button";
import { usePressAgain } from "#react/hooks/use-press-again";
import { useUiText } from "#react/hooks/use-ui-text";
import type { PressAgainButtonProps } from "#react/press-again-button/press-again-button.props";

/** A button that asks to be pressed a second time before it acts. */
export function PressAgainButton({
  children,
  armedLabel,
  timeout = PRESS_AGAIN_TIMEOUT,
  onConfirm,
  isLoading = false,
  onBlur,
  onKeyDown,
  ...rest
}: PressAgainButtonProps): ReactElement {
  const t = useUiText();
  const { isArmed, arm, disarm } = usePressAgain(timeout);
  const [isRunning, setRunning] = useState(false);
  const armed = armedLabel ?? t(CONFIRM_KEYS.ui.press_again_button.armed);

  const press = () => {
    if (!isArmed) {
      arm();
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
    <>
      <Button
        {...rest}
        isLoading={isLoading || isRunning}
        data-armed={isArmed ? "true" : undefined}
        onPress={press}
        onBlur={(event) => {
          disarm();
          onBlur?.(event);
        }}
        onKeyDown={(event) => {
          // React Aria keeps a key here unless told to go on: only Escape on an armed button is this button's.
          if (isArmed && event.key === "Escape") disarm();
          else event.continuePropagation();
          onKeyDown?.(event);
        }}
      >
        {isArmed ? armed : children}
      </Button>
      <VisuallyHidden role="status">{isArmed ? armed : ""}</VisuallyHidden>
    </>
  );
}
