/**
 * Stackra file contract:
 * Purpose: the native `LiveCursor`: another collaborator's pointer, an arrow filled in their presence colour with a
 *          surface-coloured outline, and beside it a name tag (an optional image, the name, an optional activity line)
 *          bordered in the same colour. It glides to each new position (a Reanimated timing on the theme's `fast`
 *          step) and fades while idle.
 * Boundary: hidden from VoiceOver and TalkBack, and touch passes through it: who is here is said by the PresenceBar.
 *           It is placed from the top-left of its parent with a transform, and lays out left to right whatever the
 *           app's direction, because surface coordinates are physical and a canvas is never mirrored; the name keeps
 *           its own writing direction. Reduced motion jumps instead of gliding. The colours are the theme's
 *           `chart-<slot>` and `surface`, read through Uniwind, so they follow light and dark.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0312; ADR 0346 (decision 4); WCAG 2.2 SC 1.4.1 and SC 2.3.3;
 *          STA-3422.
 */
import { MousePointer2 } from "@stackra/icons/native/lucide-icons";
import { motionTiming, STACKRA_THEME } from "@stackra/tokens";
import { cn } from "heroui-native";
import { useEffect } from "react";
import { Image, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import type { ReactElement } from "react";
import { useCSSVariable } from "uniwind";

import { presenceSlotOf } from "#core/functions/presence-slot-of.function";
import { Text } from "#native/text/text";
import type { LiveCursorProps } from "#native/live-cursor/live-cursor.props";

/** The theme's `fast` step, for the glide between positions and the idle fade. */
const FAST = motionTiming(STACKRA_THEME, "fast");

/** The opacity of an idle cursor. */
const IDLE_OPACITY = 0.4;

/** Decorative: hidden from VoiceOver and TalkBack alike, and never a touch target. */
const HIDDEN = Object.freeze({
  accessible: false,
  accessibilityElementsHidden: true,
  importantForAccessibility: "no-hide-descendants",
  pointerEvents: "none",
} as const);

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
  const isReduced = useReducedMotion();
  // The CursorLayer passes each cursor's slot resolved from its id; on its own, a cursor hashes its name.
  const slot = presenceSlotOf(name, colorSlot);
  const [colour, surface] = useCSSVariable([`--color-chart-${slot}`, "--color-surface"]);
  const left = useSharedValue(x);
  const top = useSharedValue(y);
  const opacity = useSharedValue(isIdle ? IDLE_OPACITY : 1);

  useEffect(() => {
    const timing = { duration: FAST.durationMs };
    left.set(isReduced ? x : withTiming(x, timing));
    top.set(isReduced ? y : withTiming(y, timing));
    const faded = isIdle ? IDLE_OPACITY : 1;
    opacity.set(isReduced ? faded : withTiming(faded, timing));
  }, [x, y, isIdle, isReduced, left, top, opacity]);

  const place = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateX: left.get() }, { translateY: top.get() }],
  }));
  const fill = colour === undefined ? undefined : String(colour);
  const edge = surface === undefined ? undefined : String(surface);

  return (
    <Animated.View
      {...rest}
      {...HIDDEN}
      // Physical placement: `direction: ltr` keeps the arrow first and `left` on the left in an Arabic app.
      style={[{ position: "absolute", left: 0, top: 0, direction: "ltr" }, place]}
    >
      {/* Classes go on a plain View: the Animated.View carries only the animated style. */}
      <View className={cn("flex-row items-start", className) ?? ""}>
        {/* The arrow's tip is its hotspot: pulled up and left by its own inset so the tip sits on (x, y). */}
        <View className="-mt-0.5 -ml-0.5">
          <MousePointer2
            size={20}
            strokeWidth={1.5}
            {...(edge ? { color: edge } : {})}
            {...(fill ? { fill } : {})}
          />
        </View>
        <View
          className="mt-3.5 -ml-1 max-w-48 flex-row items-center gap-1.5 rounded-[var(--radius-pill)] border-2 bg-surface py-0.5 ps-0.5 pe-2"
          style={fill ? { borderColor: fill } : undefined}
        >
          {src ? (
            <Image source={{ uri: src }} className="size-4 rounded-[var(--radius-pill)]" />
          ) : (
            <View className="ps-1" />
          )}
          <View className="shrink">
            <Text type="small" isTruncated className="font-medium">
              {name}
            </Text>
            {message ? (
              <Text type="small" tone="muted" isTruncated>
                {message}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
    </Animated.View>
  );
}
