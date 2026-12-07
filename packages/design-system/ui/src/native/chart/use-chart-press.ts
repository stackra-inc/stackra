/**
 * Stackra file contract:
 * Purpose: `useChartPress`, Victory Native's `useChartPressState` where the app installed `victory-native`, else a
 *          still press state of the same shape (never active, nothing matched), so a chart that reads
 *          `state.isActive.value` in a reaction or destructures `{ state, isActive }` does not throw on the `null`
 *          the missing-peer stand-in returns (STA-3589).
 * Boundary: a React hook. Without the peer it calls no hook, so it must not change between renders: the answer of
 *           `isVictoryNativeLoaded()` never does for the life of the app. The still state's values are plain objects
 *           shaped like Reanimated shared values; nothing writes to them.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (one declaration per file); STA-1791 (lazy optional peers);
 *          STA-3589.
 */
import type { SharedValue } from "react-native-reanimated";
import type * as VictoryNative from "victory-native";
import type { ChartPressState } from "victory-native";

import { isVictoryNativeLoaded } from "#native/skia/is-victory-native-loaded.function";
import { loadVictoryNative } from "#native/skia/load-victory-native.function";

/** What `useChartPressState` starts from: the category and one number per series (victory-native does not export it). */
type ChartPressStateInit = Parameters<typeof VictoryNative.useChartPressState>[0];

/** What `useChartPressState` returns. */
interface ChartPress<Init extends ChartPressStateInit> {
  /** The press state the chart and its crosshair read. */
  readonly state: ChartPressState<Init>;
  /** True while a finger is on the chart. */
  readonly isActive: boolean;
}

/** A shared value that holds `value` and never changes. */
const still = <T>(value: T): SharedValue<T> =>
  ({
    value,
    get: () => value,
    set: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    modify: () => undefined,
  }) as unknown as SharedValue<T>;

/** The press state of a chart with no Victory Native: never pressed. */
const stillPressOf = <Init extends ChartPressStateInit>(init: Init): ChartPress<Init> => ({
  isActive: false,
  state: {
    isActive: still(false),
    matchedIndex: still(-1),
    x: { value: still(init.x), position: still(0) },
    y: Object.fromEntries(
      Object.entries(init.y).map(([key, figure]) => [
        key,
        { value: still(figure), position: still(0) },
      ]),
    ) as ChartPressState<Init>["y"],
    yIndex: still(-1),
  },
});

/** The chart's press state: Victory Native's, or a still one where the peer is absent. */
export function useChartPress<Init extends ChartPressStateInit>(init: Init): ChartPress<Init> {
  if (!isVictoryNativeLoaded()) return stillPressOf(init);
  // oxlint-disable-next-line react-hooks/rules-of-hooks, react/hooks -- reason: the branch above is fixed for the life of the app (the peer is installed or not), so the hook order never changes
  return loadVictoryNative().useChartPressState(init);
}
