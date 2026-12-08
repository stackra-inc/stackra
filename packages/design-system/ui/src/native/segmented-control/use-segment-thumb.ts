/**
 * Stackra file contract:
 * Purpose: `useSegmentThumb(selectedKey)`, the sliding marker under the chosen segment of a native SegmentedControl:
 *          the segments report their layout, and the marker slides to the chosen one's position and width over
 *          the theme's indicator step (ADR 0501), as the web's does.
 * Boundary: internal to the SegmentedControl. Layout `x` is physical, but React Native swaps `left` for `right` under
 *           a global RTL (`I18nManager.swapLeftAndRightInRTL`), so a marker at `left: 0` plus `translateX(x)` sat
 *           under the mirror option in Arabic (STA-3708). The marker is now anchored at the logical `start` edge and
 *           moved by the segment's logical start (mirrored from `x` with the track width when the row runs RTL),
 *           signed for the direction; the row's direction is read from the segments' own order, so it is right under
 *           a global RTL and a per-view `direction` alike. The first placement and reduced motion jump without the
 *           slide.
 * Runtime: react-native
 * Governing contract: ADR 0329 (motion layer); wave 3c mobile interactions (owner approval 2026-10-28).
 */
import { useCallback, useEffect, useRef } from "react";
import type { LayoutChangeEvent } from "react-native";
import { motionTiming, STACKRA_THEME } from "@stackra/tokens";
import {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import type { SegmentThumb } from "#native/segmented-control/segment-thumb.type";

const INDICATOR = motionTiming(STACKRA_THEME, "indicator");

/** The default order: one frozen empty list, so the default does not change identity between renders. */
const NO_ORDER: readonly string[] = Object.freeze([]);

/** The slide: the indicator step's duration and curve. */
const SLIDE = Object.freeze({
  duration: INDICATOR.durationMs,
  easing: Easing.bezier(...(INDICATOR.bezier ?? [0, 0, 1, 1])),
});

/**
 * The marker's animated style, and the layout handlers of the track and of each segment.
 *
 * @param selectedKey - The chosen segment's key.
 * @param order - The segments' keys in reading order (the `items` order), used to tell an RTL row from its layout;
 *   pass a memoised array so the marker is not placed again on every render.
 */
export function useSegmentThumb(
  selectedKey: string | undefined,
  order: readonly string[] = NO_ORDER,
): SegmentThumb {
  const isReduced = useReducedMotion();
  const layouts = useRef(new Map<string, { x: number; width: number }>());
  const trackWidth = useRef<number | undefined>(undefined);
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  // Where the marker was last sent, so a layout pass that moves nothing sets nothing (and the first one jumps).
  const placed = useRef<{ shift: number; width: number } | undefined>(undefined);

  const place = useCallback(
    (key: string | undefined) => {
      const layout = key === undefined ? undefined : layouts.current.get(key);
      if (!layout) return;
      // Wait for every segment: the row's direction is read from where its first and last segments sit, and a
      // placement from a half-measured row would jump under the mirror option for a frame in RTL.
      if (order.some((id) => !layouts.current.has(id))) return;
      // The row runs RTL when its first segment sits to the right of its last one (physical `x`). With one segment
      // the offset is the same in both directions, so the row is taken as LTR.
      const first = layouts.current.get(order[0] ?? "");
      const last = layouts.current.get(order.at(-1) ?? "");
      const isRtl = first !== undefined && last !== undefined && first.x > last.x;
      if (isRtl && trackWidth.current === undefined) return; // wait for the track's width to mirror `x`
      // The logical start of the segment from the track's start edge, signed for `translateX` (physical): the marker
      // is anchored at `start: 0`, the right edge in RTL, so it moves left (negative) by the logical start there.
      const logical = isRtl ? (trackWidth.current ?? 0) - layout.x - layout.width : layout.x;
      const shift = isRtl ? -logical : logical;
      const previous = placed.current;
      if (previous !== undefined && previous.shift === shift && previous.width === layout.width)
        return;
      const jump = isReduced || previous === undefined;
      x.set(jump ? shift : withTiming(shift, SLIDE));
      width.set(jump ? layout.width : withTiming(layout.width, SLIDE));
      placed.current = { shift, width: layout.width };
    },
    [isReduced, x, width, order],
  );

  useEffect(() => place(selectedKey), [selectedKey, place]);

  const onSegmentLayout = useCallback(
    (key: string, event: LayoutChangeEvent) => {
      const { x: left, width: wide } = event.nativeEvent.layout;
      layouts.current.set(key, { x: left, width: wide });
      // Any segment's move can shift the chosen one or flip the row's measured direction; `place` skips a no-op.
      place(selectedKey);
    },
    [selectedKey, place],
  );

  const onTrackLayout = useCallback(
    (event: LayoutChangeEvent) => {
      trackWidth.current = event.nativeEvent.layout.width;
      place(selectedKey);
    },
    [selectedKey, place],
  );

  const thumbStyle = useAnimatedStyle(() => ({
    width: width.get(),
    transform: [{ translateX: x.get() }],
  }));
  return { thumbStyle, onSegmentLayout, onTrackLayout };
}
