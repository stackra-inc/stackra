/**
 * Stackra file contract:
 * Purpose: `useMainAction(input)`, the running and done state of a view's main action (`Button isMainAction`), shared
 *          by both runtimes: `press` runs the action through `useConfirmRun`, so a promise it returns keeps the action
 *          running until it settles, as the caller's `isLoading` does; `isDone` holds for the theme's `hold` cue once
 *          that promise resolved, while the route ends in a check. A rejection, or `isLoading` turning false, ends the
 *          run without it: only a resolved promise proves the work was done.
 * Boundary: the shared React layer (native composes react, ADR 0004 §1); internal, imported by path; no DOM. For any
 *           other button it hands the press back as it is and reports only `isLoading`.
 * Runtime: isomorphic
 * Governing contract: ADR 0520 (one main action); ADR 0004 §1; ADR 0501 (the `hold` motion cue); WCAG 2.2 SC 4.1.3.
 */
import { motionTiming, STACKRA_THEME } from "@stackra/tokens";
import { useEffect, useState } from "react";

import { isThenable } from "#core/functions/is-thenable.function";
import { useConfirmRun } from "#react/hooks/use-confirm-run";

/** How long the check holds once the work is done: the theme's confirmation hold. */
const HOLD = motionTiming(STACKRA_THEME, "hold");

/** What the hook needs. */
interface MainActionInput {
  /** True for the view's main action; false hands `run` back as it is. */
  readonly isMainAction: boolean;
  /** The caller's own busy flag (`isLoading`). */
  readonly isLoading: boolean;
  /** What a press runs (`onPress`, else the action's `run`); it may return a promise. */
  readonly run: (() => unknown) | undefined;
}

/** What the button draws from. */
interface MainActionState {
  /** Runs the action; for the main action, a promise it returns keeps it running until it settles. */
  readonly press: (() => unknown) | undefined;
  /** True while `isLoading` is on or the promise runs: the route travels, and presses are refused. */
  readonly isRunning: boolean;
  /** True for the hold once the promise resolved: the route is whole and ends in a check. */
  readonly isDone: boolean;
}

/**
 * The state of a main action.
 *
 * @example
 * const main = useMainAction({ isMainAction, isLoading, run: onPress });
 * <HeroButton isPending={main.isRunning} onPress={main.press}>{main.isDone ? check : icon}{label}</HeroButton>;
 */
export function useMainAction({ isMainAction, isLoading, run }: MainActionInput): MainActionState {
  const [doneAt, setDoneAt] = useState<number | null>(null);
  const tracked = useConfirmRun(
    run === undefined
      ? undefined
      : () => {
          setDoneAt(null);
          const result = run();
          // Only a resolved promise proves the work was done; a rejection passes through and ends the run.
          return isThenable(result) ? result.then(() => setDoneAt(Date.now())) : result;
        },
    isLoading,
  );
  useEffect(() => {
    if (doneAt === null) return undefined;
    const timer = setTimeout(() => setDoneAt(null), HOLD.durationMs);
    return () => clearTimeout(timer);
  }, [doneAt]);
  if (!isMainAction) return { press: run, isRunning: isLoading, isDone: false };
  return {
    press: run === undefined ? undefined : tracked.run,
    isRunning: tracked.isBusy,
    isDone: doneAt !== null && !tracked.isBusy,
  };
}
