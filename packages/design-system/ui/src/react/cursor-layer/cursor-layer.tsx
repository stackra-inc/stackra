/**
 * Stackra file contract:
 * Purpose: the web `CursorLayer`: wraps a surface (a canvas, a grid, a document) and draws the collaborators' live
 *          cursors over it on a see-through overlay, turning each cursor's surface units into screen pixels with the
 *          surface's pan and zoom, and colouring each with its person's presence slot.
 * Boundary: the root is the positioned box and the overlay is `pointer-events-none`, so the surface under it keeps
 *           every click, drag and focus; the caller writes no positioning style (the gap STA-3422 recorded). The
 *           overlay is decorative and hidden from assistive technology: the PresenceBar says who is here. The overlay
 *           sits on the theme's `raised` layer, under menus, popovers and dialogs. Coordinates are physical, so the
 *           layer is the same in right-to-left.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0165 (HeroUI v3 on web); ADR 0270 (decision 6: cursors in surface
 *          units); ADR 0346 (decision 4); STA-3422.
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import { presenceSlotOf } from "#core/functions/presence-slot-of.function";
import { LiveCursor } from "#react/live-cursor/live-cursor";
import type { CursorLayerProps } from "#react/cursor-layer/cursor-layer.props";

/** No pan and a zoom of 1: surface units are CSS pixels. */
const IDENTITY = Object.freeze({ x: 0, y: 0, zoom: 1 });

/** A surface with the collaborators' live cursors drawn over it. */
export function CursorLayer({
  cursors,
  children,
  viewport = IDENTITY,
  isVisible = true,
  className,
  ...rest
}: CursorLayerProps): ReactElement {
  return (
    <div {...rest} data-slot="cursor-layer" className={cn("relative", className)}>
      {children}
      {isVisible ? (
        <div
          aria-hidden
          data-slot="cursor-layer-overlay"
          className="pointer-events-none absolute inset-0 z-(--z-raised) overflow-hidden"
        >
          {cursors.map((cursor) => (
            <LiveCursor
              key={cursor.id}
              name={cursor.name}
              x={cursor.x * viewport.zoom + viewport.x}
              y={cursor.y * viewport.zoom + viewport.y}
              colorSlot={presenceSlotOf(cursor.id, cursor.colorSlot)}
              {...(cursor.src ? { src: cursor.src } : {})}
              {...(cursor.message ? { message: cursor.message } : {})}
              {...(cursor.isIdle ? { isIdle: true } : {})}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
