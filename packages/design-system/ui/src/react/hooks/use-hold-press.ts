/**
 * Stackra file contract:
 * Purpose: `useHoldPress({ duration, isEnabled, onComplete })`, a press that must be held: `start()` on the press,
 *          `stop()` on the release, `isHolding` in between. `onComplete` runs once the press has been held for
 *          `duration` milliseconds; a release before that runs nothing, and a press while not enabled does not start.
 * Boundary: internal, in the shared React layer; the web and native HoldConfirmDialog import it by path. It keeps the
 *           clock only: each runtime draws the fill over the same `duration` and wires its own press events. The
 *           clock stops when the component unmounts.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (layer direction); STA-3049 (type the name and hold); WCAG 2.2 SC 2.5.1.
 */
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * A press that confirms only once held.
 *
 * @example
 * const hold = useHoldPress({ duration: 1500, isEnabled: matches, onComplete: confirm });
 * <Button onPressStart={hold.start} onPressEnd={hold.stop}>Delete</Button>
 */
export function useHoldPress({
  duration,
  isEnabled,
  onComplete,
}: {
  /** How long the press is held, in milliseconds. */
  readonly duration: number;
  /** False refuses to start a hold. */
  readonly isEnabled: boolean;
  /** Runs once the press has been held for `duration`. */
  readonly onComplete: () => void;
}): { readonly isHolding: boolean; readonly start: () => void; readonly stop: () => void } {
  const [isHolding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
  }, []);

  const start = () => {
    if (!isEnabled || timer.current !== undefined) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      setHolding(false);
      onComplete();
    }, duration);
  };

  useEffect(() => () => clearTimeout(timer.current), []);
  return { isHolding, start, stop };
}
