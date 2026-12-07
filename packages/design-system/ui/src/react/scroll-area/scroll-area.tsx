/**
 * Stackra file contract:
 * Purpose: the web `ScrollArea` on HeroUI v3's ScrollShadow: a bounded region that scrolls, its edges fading while
 *          there is more to see in that direction.
 * Boundary: a named, focusable region (`tabIndex=0`) so keyboard users can scroll it with the arrow keys; the fades are
 *           a mask, so they follow any background. Horizontal fades follow the reading direction. `ref` reaches the
 *           scrolling element and `onScroll` its scroll events, so a live log can follow its newest line (STA-3434).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); WCAG 2.2 SC 2.1.1 and 2.4.7; STA-1371.
 */
import { ScrollShadow, cn } from "@heroui/react";
import type { ReactElement } from "react";

import type { ScrollAreaProps } from "#react/scroll-area/scroll-area.props";

/** A region that scrolls with faded edges. */
export function ScrollArea({
  children,
  label,
  orientation = "vertical",
  maxSize,
  fadeSize = 40,
  className,
  ref,
  onScroll,
}: ScrollAreaProps): ReactElement {
  const isVertical = orientation === "vertical";
  return (
    <ScrollShadow
      // The scrolling element itself, for a caller that reads or sets its scroll position (STA-3434).
      {...(ref === undefined ? {} : { ref })}
      {...(onScroll === undefined ? {} : { onScroll })}
      role="region"
      aria-label={label}
      tabIndex={0}
      orientation={orientation}
      size={fadeSize}
      data-slot="scroll-area"
      style={
        maxSize === undefined
          ? undefined
          : isVertical
            ? { maxHeight: maxSize }
            : { maxWidth: maxSize }
      }
      className={cn(
        "rounded-[var(--radius-container)] outline-none focus-visible:[outline-style:var(--focus-ring-style)] focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-focus",
        className,
      )}
    >
      {children}
    </ScrollShadow>
  );
}
