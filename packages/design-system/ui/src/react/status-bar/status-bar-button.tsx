/**
 * Stackra file contract:
 * Purpose: the web `StatusBar.Button`: a status bar item that opens what it reports (a problems count, the money line,
 *          the environment, a sync state). It is the house `Button` in its ghost look sized to the bar (22 px high,
 *          12 px words, muted until hovered) with the item's dot or icon, tone and words inside; `onPress` runs it and
 *          `href` makes it a link. With `isLive` its words are a polite live region. An icon-only button is named by
 *          `label`, which then also carries the tone's word.
 * Boundary: on `#react/button/button`, so press, keyboard, focus, links and the disabled state are React Aria's and
 *           HeroUI's; utilities over HeroUI's classes set the size. The focus ring is drawn inset with no offset, so it
 *           stays whole at the window's edge. A 22 px item meets WCAG 2.2 SC 2.5.8 through its spacing exception: it is
 *           at least 24 px wide and the bar keeps a 24 px circle on it clear of every other target. The live region
 *           wraps the button, because a role inside a button is not exposed. An icon-only button keeps its width; one
 *           with words gives way, its words truncating. Reached as `StatusBar.Button`; the barrel exports its props
 *           type only.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0165 (HeroUI v3 on web); STA-3811 (G4); WCAG 2.2 SC 1.4.1, 2.4.7,
 *          2.5.3, 2.5.8 and 4.1.3.
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import { statusBarTonePrefix } from "#core/functions/status-bar-tone-prefix.function";
import type { LiveRegion } from "#core/types/live-region.type";
import { Button } from "#react/button/button";
import { useUiText } from "#react/hooks/use-ui-text";
import { StatusBarContent } from "#react/status-bar/status-bar-content";
import type { StatusBarButtonProps } from "#react/status-bar/status-bar-button.props";

/** A polite live region: a change is read once, after whatever the viewer is hearing. */
const POLITE: LiveRegion = Object.freeze({ role: "status", "aria-live": "polite" } as const);

/** A status bar item that opens what it reports. */
export function StatusBarButton({
  icon,
  tone = "default",
  hasDot,
  isLive = false,
  children,
  label,
  className,
  ...rest
}: StatusBarButtonProps): ReactElement {
  const prefix = statusBarTonePrefix(useUiText(), tone);
  return (
    <span
      {...(isLive ? POLITE : {})}
      data-slot="status-bar-item"
      data-tone={tone}
      className={children == null ? "flex shrink-0" : "flex min-w-6"}
    >
      <Button
        {...rest}
        variant="ghost"
        size="sm"
        // A label replaces the words as the name, so it carries the tone's word itself.
        label={label === undefined || prefix === undefined ? label : `${prefix} ${label}`}
        // A string, never `undefined`: HeroUI's button takes a class or a class function, and nothing else.
        className={
          cn(
            // 5.5 spacing steps (22 px on the default scale), muted until hovered, the focus ring inside the item.
            "h-5.5 min-w-6 justify-start gap-1 rounded-[var(--radius-control-inner)] px-2 text-xs font-normal text-muted hover:text-foreground data-[focus-visible]:ring-inset data-[focus-visible]:ring-offset-0",
            className,
          ) ?? ""
        }
      >
        <StatusBarContent icon={icon} tone={tone} hasDot={hasDot}>
          {children}
        </StatusBarContent>
      </Button>
    </span>
  );
}
