/**
 * Stackra file contract:
 * Purpose: the web `StatusBar.Item`: plain words in the status bar, 22 px high, with an optional icon or dot in its
 *          tone's colour and the tone in words; with `isLive` it is a polite live region, so each change of its words
 *          is read out once without moving focus (a run's progress, a sync state).
 * Boundary: never focusable and never a press target: an item that opens something is a `StatusBar.Button`. Reached as
 *           `StatusBar.Item`; the barrel exports its props type only. Every other `span` attribute passes through.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); STA-3811 (G4); WCAG 2.2 SC 1.4.1 and 4.1.3 (status messages).
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import type { LiveRegion } from "#core/types/live-region.type";
import { StatusBarContent } from "#react/status-bar/status-bar-content";
import type { StatusBarItemProps } from "#react/status-bar/status-bar-item.props";

/** A polite live region: a change is read once, after whatever the viewer is hearing. */
const POLITE: LiveRegion = Object.freeze({ role: "status", "aria-live": "polite" } as const);

/** Words in the status bar, their state drawn and said. */
export function StatusBarItem({
  icon,
  tone = "default",
  hasDot,
  isLive = false,
  children,
  className,
  ...rest
}: StatusBarItemProps): ReactElement {
  return (
    <span
      {...rest}
      {...(isLive ? POLITE : {})}
      data-slot="status-bar-item"
      data-tone={tone}
      // 5.5 spacing steps: 22 px on the default 4 px scale.
      className={cn("flex h-5.5 min-w-6 items-center px-2", className)}
    >
      <StatusBarContent icon={icon} tone={tone} hasDot={hasDot}>
        {children}
      </StatusBarContent>
    </span>
  );
}
