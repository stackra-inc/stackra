/**
 * Stackra file contract:
 * Purpose: `usePressAgain(timeout)`, the armed state of a press-again control: `isArmed`, `arm()`, which starts the
 *          clock (again, when it was already armed), and `disarm()`. It disarms by itself once `timeout` milliseconds
 *          pass without a second press.
 * Boundary: internal, in the shared React layer; the web and native PressAgainButton import it by path. What arms and
 *           what confirms is the button's; this holds only the state and its clock.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (layer direction); STA-3049 (press again within four seconds).
 */
import { useCallback, useEffect, useState } from "react";

/**
 * The armed state of a press-again control.
 *
 * @example
 * const { isArmed, arm, disarm } = usePressAgain(4000);
 */
export function usePressAgain(timeout: number): {
  readonly isArmed: boolean;
  readonly arm: () => void;
  readonly disarm: () => void;
} {
  // 0 while disarmed; each arm takes a new number, so arming again restarts the clock.
  const [armed, setArmed] = useState(0);

  useEffect(() => {
    if (armed === 0) return undefined;
    const timer = setTimeout(() => setArmed(0), timeout);
    return () => clearTimeout(timer);
  }, [armed, timeout]);

  const arm = useCallback(() => setArmed((count) => count + 1), []);
  const disarm = useCallback(() => setArmed(0), []);
  return { isArmed: armed !== 0, arm, disarm };
}
