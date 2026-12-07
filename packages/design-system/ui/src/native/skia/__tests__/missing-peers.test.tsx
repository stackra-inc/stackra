/**
 * Stackra file contract:
 * Purpose: proves the native charts render in an app without the optional `@shopify/react-native-skia` and
 *          `victory-native` peers (STA-3589): `loadSkia` and `loadVictoryNative` answer the real `SKIA_MISSING`
 *          stand-in, as they do on a phone without the peers, and the sparkline (every kind), a `Stat` with a
 *          sparkline, the cartesian, composed, candlestick, waterfall, radar, radial, donut and heatmap charts all
 *          render without throwing, keeping their accessible name and spoken value; `ChartExport` offers no image
 *          share; `useChartPaint`, `alphaOf` and `mixOf` read their colours through the CSS fallback.
 * Boundary: React Native, Reanimated, Uniwind and HeroUI Native do not run in vitest, so they are plain DOM stand-ins;
 *           Skia and Victory Native are the package's own missing-peer stand-in, not mocks of the peers.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-1791 (lazy optional peers); STA-3589.
 */
// @vitest-environment jsdom
import { act, render, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";

import type { DesignSystemState } from "#contracts/types/design-system-state.type";
import { AreaChart } from "#native/area-chart/area-chart";
import { BarChart } from "#native/bar-chart/bar-chart";
import { CandlestickChart } from "#native/candlestick-chart/candlestick-chart";
import { alphaOf } from "#native/chart/alpha-of.function";
import { mixOf } from "#native/chart/mix-of.function";
import { useChartPaint } from "#native/chart/use-chart-paint";
import { useChartPress } from "#native/chart/use-chart-press";
import { ChartExport } from "#native/chart-export/chart-export";
import { ComposedChart } from "#native/composed-chart/composed-chart";
import { DesignSystemContext } from "#native/design-system-provider/design-system-context";
import { DonutChart } from "#native/donut-chart/donut-chart";
import { HeatmapChart } from "#native/heatmap-chart/heatmap-chart";
import { RadarChart } from "#native/radar-chart/radar-chart";
import { RadialBarChart } from "#native/radial-bar-chart/radial-bar-chart";
import { isSkiaLoaded } from "#native/skia/is-skia-loaded.function";
import { isVictoryNativeLoaded } from "#native/skia/is-victory-native-loaded.function";
import { Sparkline } from "#native/sparkline/sparkline";
import { Stat } from "#native/stat/stat";
import { WaterfallChart } from "#native/waterfall-chart/waterfall-chart";

const state = vi.hoisted(() => ({
  views: [] as Record<string, unknown>[],
  menus: [] as Record<string, unknown>[],
}));

// The missing peers: both loaders answer the package's own stand-in, exactly as on a phone without them.
vi.mock("#native/skia/load-skia.function", async () => {
  const { SKIA_MISSING } = await import("#native/skia/skia-missing.constant");
  return { loadSkia: () => SKIA_MISSING };
});
vi.mock("#native/skia/load-victory-native.function", async () => {
  const { SKIA_MISSING } = await import("#native/skia/skia-missing.constant");
  return { loadVictoryNative: () => SKIA_MISSING };
});

vi.mock("react-native", async () => {
  const { createElement } = await import("react");
  return {
    I18nManager: { isRTL: false },
    Share: { share: async () => ({ action: "sharedAction" }) },
    StyleSheet: { absoluteFill: {} },
    View: (props: Record<string, unknown>) => {
      state.views.push(props);
      return createElement("div", null, props["children"] as ReactNode);
    },
    ScrollView: (props: Record<string, unknown>) =>
      createElement("div", null, props["children"] as ReactNode),
    Pressable: (props: Record<string, unknown>) =>
      createElement(
        "button",
        { type: "button", onClick: props["onPress"] as () => void },
        props["children"] as ReactNode,
      ),
  };
});
vi.mock("#native/text/text", async () => {
  const { createElement } = await import("react");
  return {
    Text: (props: Record<string, unknown>) =>
      createElement("span", null, props["children"] as ReactNode),
  };
});
vi.mock("#native/chip/chip", async () => {
  const { createElement } = await import("react");
  return {
    Chip: (props: Record<string, unknown>) =>
      createElement("em", null, props["children"] as ReactNode),
  };
});
vi.mock("#native/kpi/trend-chip", () => ({ TrendChip: () => null }));
vi.mock("#native/progress-bar/progress-bar", () => ({ ProgressBar: () => null }));
vi.mock("#native/action-menu/action-menu", () => ({
  ActionMenu: (props: Record<string, unknown>) => {
    state.menus.push(props);
    return null;
  },
}));
vi.mock("#native/haptics/haptics", () => ({ haptics: { play: () => undefined } }));
vi.mock("heroui-native", () => ({ useThemeColor: () => "#ffffff" }));
// The theme as a stylesheet generated today writes it: a hex per role, the Stackra accent included.
vi.mock("uniwind", () => ({
  useCSSVariable: (names: string[]) =>
    names.map((name) => (name === "--material-highlight-share" ? undefined : "#647282")),
}));
vi.mock("react-native-reanimated", () => ({
  useReducedMotion: () => false,
  useSharedValue: (value: unknown) => ({ value, set: () => undefined }),
  useDerivedValue: (compute: () => unknown) => ({ value: compute() }),
  useAnimatedReaction: () => undefined,
  withTiming: (value: unknown) => value,
  runOnJS: (callback: unknown) => callback,
}));

/** Renders in an English provider with motion off, so a `Stat`'s figure shows at once rather than counting up. */
const within = (node: ReactNode) =>
  render(
    <DesignSystemContext
      value={{ locale: "en", direction: "ltr", resolvedMotion: "none" } as DesignSystemState}
    >
      {node}
    </DesignSystemContext>,
  );

/** The accessible images rendered, by name. */
const images = () =>
  state.views
    .filter((view) => view["accessibilityRole"] === "image")
    .map((view) => view["accessibilityLabel"]);

/** Lays out every view that measures itself at `width` points, as React Native would. */
const layOut = (width: number) =>
  act(() => {
    for (const view of state.views.filter((item) => typeof item["onLayout"] === "function"))
      (view["onLayout"] as (event: unknown) => void)({
        nativeEvent: { layout: { width, height: 200 } },
      });
  });

const DATA = [
  { month: "Jan", desktop: 1186, mobile: 80 },
  { month: "Feb", desktop: 305, mobile: 200 },
];
const SERIES = [
  { key: "desktop", label: "Desktop" },
  { key: "mobile", label: "Mobile" },
];

beforeEach(() => {
  state.views.length = 0;
  state.menus.length = 0;
});

describe("without the Skia and victory-native peers", () => {
  it("knows the peers are absent", () => {
    expect(isSkiaLoaded()).toBe(false);
    expect(isVictoryNativeLoaded()).toBe(false);
  });

  it.each(["line", "area", "bar"] as const)(
    "renders a %s Sparkline as its name and numbers, with no plot",
    (kind) => {
      within(<Sparkline data={[1, 2]} label="Spend" kind={kind} />);
      const box = state.views.find((view) => view["accessibilityRole"] === "image");
      expect(box).toMatchObject({
        accessibilityLabel: "Spend",
        accessibilityValue: { text: "1, 2" },
        style: { height: 32 },
      });
    },
  );

  it("renders a Stat with a sparkline (the Tanel crash)", () => {
    const { container } = within(<Stat label="Spend" value={2410} sparkline={[1820, 2410]} />);
    expect(container.textContent).toContain("Spend");
    expect(container.textContent).toContain("2,410");
    expect(images()).toContain("Spend");
  });

  it("renders the cartesian and composed charts as their frame", () => {
    within(<AreaChart data={DATA} series={SERIES} xKey="month" label="Area" />);
    within(<BarChart data={DATA} series={SERIES} xKey="month" label="Bars" />);
    within(
      <ComposedChart data={DATA} series={SERIES} xKey="month" label="Mix" lineKeys={["mobile"]} />,
    );
    layOut(300);
    expect(images()).toEqual(expect.arrayContaining(["Area", "Bars", "Mix"]));
  });

  it("renders the candlestick and waterfall charts with a still press state", () => {
    within(
      <CandlestickChart
        data={[{ date: "D1", open: 10, high: 14, low: 9, close: 12, volume: 50 }]}
        label="Price"
      />,
    );
    within(
      <WaterfallChart
        start={{ label: "Q3", value: 100 }}
        steps={[{ key: "a", label: "New", value: 30 }]}
        endLabel="Q4"
        label="Profit"
      />,
    );
    layOut(300);
    expect(images()).toEqual(expect.arrayContaining(["Price", "Profit"]));
  });

  it("renders the radar and radial charts once laid out, building no Skia path", () => {
    within(<RadarChart data={DATA} series={SERIES.slice(0, 1)} xKey="month" label="Radar" />);
    within(
      <RadialBarChart
        data={[{ name: "a", value: 3 }]}
        series={[{ key: "a", label: "A" }]}
        nameKey="name"
        valueKey="value"
        label="Goals"
        centerLabel="Total"
      />,
    );
    // Laying out is what reached Skia.Path.Make() (the stand-in's null) before the fix.
    expect(() => layOut(300)).not.toThrow();
    expect(images()).toEqual(expect.arrayContaining(["Radar", "Goals"]));
  });

  it("renders the donut and the view-drawn heatmap", () => {
    within(
      <DonutChart
        data={[{ browser: "a", visitors: 3 }]}
        series={[{ key: "a", label: "A" }]}
        nameKey="browser"
        valueKey="visitors"
        label="Browsers"
      />,
    );
    within(
      <HeatmapChart
        data={[
          { d: "Mon", h: "9", n: 1 },
          { d: "Mon", h: "10", n: 4 },
        ]}
        xKey="h"
        yKey="d"
        valueKey="n"
        label="Orders"
      />,
    );
    layOut(300);
    expect(images()).toEqual(expect.arrayContaining(["Browsers", "Orders"]));
  });

  it("offers no image share in ChartExport, only the CSV", () => {
    within(
      <ChartExport
        fileName="spend"
        label="Share"
        data={{ head: ["Month", "Spend"], rows: [["Jan", 1]] }}
      >
        {null}
      </ChartExport>,
    );
    const sections = (state.menus[0]?.["sections"] ?? []) as { items: { id: string }[] }[];
    const items = sections.flatMap((section) => section.items);
    expect(items.map((item) => item.id)).toEqual(["csv"]);
  });
});

describe("chart colours and press state without Skia", () => {
  it("reads the theme paint through the CSS fallback", () => {
    const { result } = renderHook(() => useChartPaint(["chart-ramp-3"]));
    expect(result.current.series[0]).toBe("#647282");
    expect(result.current.grid).toBe("rgba(100, 114, 130, 0.15)");
  });

  it("parses hex, rgb and oklch colours in alphaOf and mixOf", () => {
    expect(alphaOf("#fff", 0.5)).toBe("rgba(255, 255, 255, 0.5)");
    expect(alphaOf("rgb(10 20 30)", 1)).toBe("rgba(10, 20, 30, 1)");
    expect(alphaOf("rgba(10, 20, 30, 0.4)", 1)).toBe("rgba(10, 20, 30, 1)");
    expect(alphaOf("rgb(100% 0% 50%)", 1)).toBe("rgba(255, 0, 128, 1)");
    expect(alphaOf("oklch(0.546 0.03 252)", 1)).toBe("rgba(100, 114, 130, 1)");
    expect(alphaOf("not a colour", 1)).toBe("rgba(0, 0, 0, 1)");
    expect(alphaOf("oklch(nonsense)", 1)).toBe("rgba(0, 0, 0, 1)");
    expect(alphaOf("#12345", 1)).toBe("rgba(0, 0, 0, 1)");
    expect(alphaOf("#zzz", 1)).toBe("rgba(0, 0, 0, 1)");
    expect(mixOf("#00000080", "#ffffff", 0.5)).toBe("rgba(128, 128, 128, 0.5019607843137255)");
    expect(mixOf("transparent", "#ffffff", 1)).toBe("rgba(255, 255, 255, 0)");
  });

  it("gives a still press state shaped like Victory's", () => {
    const { result } = renderHook(() => useChartPress({ x: "", y: { low: 0, high: 2 } }));
    expect(result.current.isActive).toBe(false);
    expect(result.current.state.isActive.value).toBe(false);
    expect(result.current.state.matchedIndex.value).toBe(-1);
    expect(result.current.state.y.high.value.value).toBe(2);
    expect(result.current.state.x.position.value).toBe(0);
  });
});
