/**
 * Stackra file contract:
 * Purpose: `useSuccessCountdown(options)`, the countdown that closes a finished step when nothing failed: one tick a
 *          second that holds while the step is out of view, `onFinish` once at zero, and a `stop` that ends it for good.
 * Boundary: internal, in the shared React layer (web and native); no DOM or React Native import: the runtime passes
 *           `isVisible`. A new length restarts the count from that length, never from a stale zero.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (the shared React layer); STA-3747 (plan S4, owner approval 2026-12-08: the
 *          countdown runs only when nothing failed, pauses while the tab is hidden, and stops for good on a press or
 *          a key in the step).
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { successCountdownTick } from "#core/functions/success-countdown-tick.function";
import type { SuccessCountdown } from "#react/hooks/success-countdown.type";
import type { SuccessCountdownOptions } from "#react/hooks/success-countdown-options.type";

/**
 * The countdown of a finished step.
 *
 * @param options - the length, whether it may close, how to tell it is in view, and `onFinish`.
 * @returns the seconds left, whether it runs, and `stop`.
 * @example
 * const countdown = useSuccessCountdown({ seconds: 10, canClose: true, isVisible, onFinish: close });
 */
export function useSuccessCountdown(options: SuccessCountdownOptions): SuccessCountdown {
  const { seconds, canClose, isVisible, onFinish } = options;
  const [remaining, setRemaining] = useState(seconds);
  const [startedWith, setStartedWith] = useState(seconds);
  // The length changed while the step shows: start again from the new length (adjusting state while rendering).
  if (startedWith !== seconds) {
    setStartedWith(seconds);
    setRemaining(seconds);
  }
  const [isStopped, setStopped] = useState(false);
  const isCounting = canClose && seconds > 0 && onFinish !== undefined && !isStopped;
  const isTicking = isCounting && remaining > 0;
  // Read at tick time, so a new `isVisible` or `onFinish` from the caller never restarts the timer.
  const latest = useRef({ isVisible, onFinish });
  useEffect(() => {
    latest.current = { isVisible, onFinish };
  }, [isVisible, onFinish]);
  useEffect(() => {
    if (!isTicking) return;
    const id = setInterval(
      () => setRemaining((left) => successCountdownTick(left, latest.current.isVisible())),
      1000,
    );
    return () => clearInterval(id);
  }, [isTicking]);
  // Zero is reached once: the timer has stopped, so this runs again only if the length changes.
  useEffect(() => {
    if (isCounting && remaining === 0) latest.current.onFinish?.();
  }, [isCounting, remaining]);
  const stop = useCallback(() => setStopped(true), []);
  return { remaining, isRunning: isTicking, stop };
}
