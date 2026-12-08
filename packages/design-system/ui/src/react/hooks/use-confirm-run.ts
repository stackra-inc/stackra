/**
 * Stackra file contract:
 * Purpose: `useConfirmRun(onConfirm, isLoading)`, the busy state of a confirm that stays in place (PressAgainButton,
 *          InlineConfirm) on web and native: `run()` calls `onConfirm`, and a promise it returns keeps the part busy
 *          until it settles, either way; the caller's own `isLoading` keeps it busy too.
 * Boundary: internal, in the shared React layer: the web and native parts import it by path. A rejection is only
 *           waited for here: reporting it is the app's, from `onConfirm`.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (the shared React layer); ADR 0302 (decision 3); STA-3049 (confirm by cost).
 */
import { useState } from "react";

import { isThenable } from "#core/functions/is-thenable.function";

/**
 * Runs a confirm and stays busy while its promise runs.
 * @example
 * const { isBusy, run } = useConfirmRun(onConfirm, isLoading);
 * <Button isLoading={isBusy} onPress={run}>{confirmLabel}</Button>;
 */
export function useConfirmRun(
  onConfirm: (() => unknown) | undefined,
  isLoading = false,
): { readonly isBusy: boolean; readonly run: () => void } {
  const [isRunning, setRunning] = useState(false);
  return {
    isBusy: isLoading || isRunning,
    run: () => {
      const result = onConfirm?.();
      if (!isThenable(result)) return;
      setRunning(true);
      const settle = () => setRunning(false);
      result.then(settle, settle);
    },
  };
}
