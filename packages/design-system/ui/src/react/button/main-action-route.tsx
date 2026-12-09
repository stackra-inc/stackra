/**
 * Stackra file contract:
 * Purpose: `MainActionRoute`, the route of a running main action (`Button isMainAction`): a 2 px line in the label's
 *          colour along the button's bottom edge with a dot at its head, growing from the inline start (the right in
 *          Arabic) as `useRouteProgress` trickles towards the end, and whole, without the dot, once the work is done
 *          and the button shows its check. Under reduced motion it holds still progress and never moves.
 * Boundary: web; decorative (`aria-hidden`, pointer events pass through) and absolute in the button, which HeroUI's
 *           `.button` positions; draws nothing while the action is idle. Not exported from `./react`.
 * Runtime: browser
 * Governing contract: ADR 0520 (one main action); gap inventory row 29 (the trickle); WCAG 2.2 SC 2.3.3.
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import { useMotion } from "#react/design-system-provider/use-motion";
import { useRouteProgress } from "#react/route-progress/use-route-progress";

/** The props of the route. */
interface MainActionRouteProps {
  /** True while the work runs: the line travels. */
  readonly isRunning: boolean;
  /** True once the work is done: the line is whole. */
  readonly isDone: boolean;
}

/** The route line of a main action, or nothing while it is idle. */
export function MainActionRoute({ isRunning, isDone }: MainActionRouteProps): ReactElement | null {
  const isReduced = useMotion() !== "full";
  const { value } = useRouteProgress(isRunning, isReduced);
  if (!isRunning && !isDone) return null;
  return (
    <span
      aria-hidden="true"
      data-slot="main-action-route"
      data-done={isDone || undefined}
      className="pointer-events-none absolute inset-x-1.5 bottom-0.5 flex h-1 items-center"
    >
      <span
        data-slot="main-action-route-line"
        className={cn(
          "h-0.5 rounded-[var(--radius-pill)] bg-current",
          !isReduced && "transition-[inline-size] duration-[var(--duration-base)] ease-out",
        )}
        style={{ inlineSize: `${Math.round((isDone ? 1 : value) * 100)}%` }}
      />
      {isDone ? null : (
        <span className="-ms-0.5 size-1 shrink-0 rounded-[var(--radius-pill)] bg-current" />
      )}
    </span>
  );
}
