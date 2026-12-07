/**
 * Stackra file contract:
 * Purpose: the native `CursorLayer`: wraps a surface (a canvas, a board, a document) and draws the collaborators' live
 *          cursors over it on a see-through overlay, turning each cursor's surface units into screen points with the
 *          surface's pan and zoom, and colouring each with its person's presence slot.
 * Boundary: the overlay ignores touches (`pointerEvents="none"`), so the surface keeps every tap and gesture, and it is
 *           hidden from VoiceOver and TalkBack: the PresenceBar says who is here. The caller writes no positioning
 *           style (the gap STA-3422 recorded). Coordinates are physical, so the layer is the same in right-to-left.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0312; ADR 0270 (decision 6: cursors in surface units); ADR 0346
 *          (decision 4); STA-3422.
 */
import { cn } from "heroui-native";
import { View } from "react-native";
import type { ReactElement } from "react";

import { presenceSlotOf } from "#core/functions/presence-slot-of.function";
import { LiveCursor } from "#native/live-cursor/live-cursor";
import type { CursorLayerProps } from "#native/cursor-layer/cursor-layer.props";

/** No pan and a zoom of 1: surface units are points. */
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
    <View {...rest} className={cn("relative", className) ?? ""}>
      {children}
      {isVisible ? (
        <View
          pointerEvents="none"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className="absolute inset-0 overflow-hidden"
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
        </View>
      ) : null}
    </View>
  );
}
