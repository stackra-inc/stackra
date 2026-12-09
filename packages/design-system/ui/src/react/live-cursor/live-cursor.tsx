/**
 * Stackra file contract:
 * Purpose: the web `LiveCursor`: another collaborator's pointer, an arrow filled in their presence colour with a
 *          surface-coloured outline, and beside it a name tag (an optional image, the name, an optional activity line)
 *          bordered in the same colour. It glides to each new position over the theme's `fast` step; while idle its
 *          arrow and the tag's border fade, never the tag's words, which keep 4.5:1 (WCAG 1.4.3; axe measured the
 *          faded name at 2.7:1 in light, STA-3866).
 * Boundary: decorative (`aria-hidden`): who is here is said by the PresenceBar, never by a moving pointer. It is
 *           placed from the top-left of its positioned parent (the CursorLayer) with a transform, because surface
 *           coordinates are physical and a canvas is never mirrored in right-to-left; the name tag's text still takes
 *           its own direction (`dir="auto"`). Reduced motion jumps instead of gliding. The name tag sits on the surface
 *           colour with foreground text, so it reads in light and dark whatever the presence colour is.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0165 (HeroUI v3 on web); ADR 0346 (decision 4); WCAG 2.2 SC 1.4.1,
 *          SC 1.4.3 and SC 2.3.3; STA-3422.
 */
import { cn } from "@heroui/react";
import { MousePointer2 } from "@stackra/icons/react/lucide-icons";
import type { CSSProperties, ReactElement } from "react";

import { presenceSlotOf } from "#core/functions/presence-slot-of.function";
import type { LiveCursorProps } from "#react/live-cursor/live-cursor.props";

/** The glide between positions: the theme's `fast` step, none under reduced motion. */
const GLIDE =
  "transition-transform duration-(--duration-fast) ease-out motion-reduce:transition-none";

/** The idle fade of the arrow and the tag's border: the theme's `fast` step, none under reduced motion. */
const FADE =
  "transition-[opacity,border-color] duration-(--duration-fast) ease-out motion-reduce:transition-none";

/** A collaborator's live pointer with their name tag. */
export function LiveCursor({
  name,
  x,
  y,
  colorSlot,
  src,
  message,
  isIdle = false,
  className,
  ...rest
}: LiveCursorProps): ReactElement {
  // The CursorLayer passes each cursor's slot resolved from its id, so a person has the PresenceBar's colour; a
  // LiveCursor used on its own without a slot falls back to a slot hashed from the name.
  const colour = `chart-${presenceSlotOf(name, colorSlot)}`;
  // The one inline style of the part: the position changes every frame and the colour per person, neither of which a
  // class can carry. Callers write no style of their own (the props refuse `style`).
  const style = {
    "--live-cursor-color": `var(--${colour})`,
    transform: `translate3d(${x}px, ${y}px, 0)`,
  } as CSSProperties;

  return (
    <div
      {...rest}
      aria-hidden
      data-slot="live-cursor"
      data-color={colour}
      {...(isIdle ? { "data-idle": "" } : {})}
      style={style}
      className={cn(
        "pointer-events-none absolute top-0 left-0 flex items-start will-change-transform",
        GLIDE,
        className,
      )}
    >
      {/* The arrow's tip is its hotspot: pulled up and left by its own inset so the tip sits on (x, y). */}
      <MousePointer2
        data-slot="live-cursor-pointer"
        size={20}
        strokeWidth={1.5}
        className={cn(
          "-mt-0.5 -ml-0.5 shrink-0 fill-(--live-cursor-color) stroke-(--surface) drop-shadow-sm",
          FADE,
          isIdle ? "opacity-40" : "opacity-100",
        )}
      />
      <span
        data-slot="live-cursor-tag"
        className={cn(
          "mt-3.5 -ml-1 flex max-w-48 items-center gap-1.5 rounded-[var(--radius-pill)] border-2 bg-surface py-0.5 ps-0.5 pe-2 text-xs text-foreground shadow-(--floating-shadow)",
          FADE,
          isIdle
            ? "border-[color-mix(in_oklab,var(--live-cursor-color)_40%,transparent)]"
            : "border-(--live-cursor-color)",
        )}
      >
        {src ? (
          <img
            data-slot="live-cursor-image"
            src={src}
            alt=""
            className="size-4 shrink-0 rounded-[var(--radius-pill)] object-cover"
          />
        ) : (
          <span aria-hidden className="ps-1" />
        )}
        <span className="grid min-w-0">
          <span dir="auto" data-slot="live-cursor-name" className="truncate font-medium">
            {name}
          </span>
          {message ? (
            <span dir="auto" data-slot="live-cursor-message" className="truncate text-muted">
              {message}
            </span>
          ) : null}
        </span>
      </span>
    </div>
  );
}
