/**
 * Stackra file contract:
 * Purpose: proves the native LiveCursor is hidden from VoiceOver and TalkBack and ignores touches, lays out left to
 *          right at its position, fills the arrow with its slot colour and outlines it with the surface, shows the
 *          name, image and activity line, glides over the theme's fast step (jumps under reduced motion) and fades
 *          while idle.
 * Boundary: React Native does not render in vitest: react-native, reanimated, uniwind, the icon and Text are recording
 *           stand-ins; what reaches them is checked.
 * Runtime: node
 * Governing contract: ADR 0022 (test placement); ADR 0302 (decision 3); ADR 0346 (decision 4); STA-3422.
 */
// @vitest-environment jsdom
import { render } from "@testing-library/react";

import { LiveCursor } from "#native/live-cursor/live-cursor";

const seen = vi.hoisted(() => ({
  props: {} as Record<string, Record<string, unknown>>,
  all: [] as { name: string; props: Record<string, unknown> }[],
  reduced: false,
  sets: [] as unknown[],
}));

/** A recording stand-in: keeps its props and renders a DOM element with its children. */
const stand = vi.hoisted(() => (name: string, tag = "div") => async () => {
  const { createElement } = await import("react");
  return (props: Record<string, unknown>) => {
    seen.props[name] = props;
    seen.all.push({ name, props });
    return createElement(tag, { "data-testid": name }, props["children"] as never);
  };
});

vi.mock("react-native", async () => ({
  View: await stand("View")(),
  Image: await stand("Image", "img")(),
}));
vi.mock("react-native-reanimated", async () => ({
  default: { View: await stand("Animated.View")() },
  useAnimatedStyle: (worklet: () => unknown) => worklet(),
  useReducedMotion: () => seen.reduced,
  useSharedValue: (initial: number) => ({
    get: () => initial,
    set: (next: unknown) => seen.sets.push(next),
  }),
  withTiming: (to: number, config: unknown) => ({ to, config }),
}));
vi.mock("heroui-native", () => ({
  cn: (...names: unknown[]) => names.filter(Boolean).join(" "),
}));
vi.mock("uniwind", () => ({
  useCSSVariable: (names: string[]) => names.map((n) => `value(${n})`),
}));
vi.mock("@stackra/icons/native/lucide-icons", async () => ({
  MousePointer2: await stand("MousePointer2")(),
}));
vi.mock("#native/text/text", async () => ({ Text: await stand("Text", "span")() }));

describe("LiveCursor (native)", () => {
  beforeEach(() => {
    seen.props = {};
    seen.all = [];
    seen.sets = [];
    seen.reduced = false;
  });

  it("is hidden, touch-transparent and placed left to right at (x, y)", () => {
    render(<LiveCursor name="Ada Lovelace" x={40} y={12} colorSlot={4} />);
    const root = seen.props["Animated.View"] ?? {};
    expect(root["accessibilityElementsHidden"]).toBe(true);
    expect(root["importantForAccessibility"]).toBe("no-hide-descendants");
    expect(root["pointerEvents"]).toBe("none");
    const [placement, animated] = root["style"] as [
      Record<string, unknown>,
      Record<string, unknown>,
    ];
    expect(placement).toEqual({ position: "absolute", left: 0, top: 0, direction: "ltr" });
    expect(animated["transform"]).toEqual([{ translateX: 40 }, { translateY: 12 }]);
    expect(animated["opacity"]).toBe(1);
  });

  it("fills the arrow with its slot colour, outlined by the surface, and names the tag", () => {
    const { container } = render(<LiveCursor name="ليلى أحمد" x={0} y={0} colorSlot={2} />);
    expect(seen.props["MousePointer2"]?.["fill"]).toBe("value(--color-chart-2)");
    expect(seen.props["MousePointer2"]?.["color"]).toBe("value(--color-surface)");
    expect(container.textContent).toContain("ليلى أحمد");
    expect(seen.props["Image"]).toBeUndefined();
  });

  it("shows the image and the activity line", () => {
    const { container } = render(
      <LiveCursor name="Omar" x={0} y={0} src="https://x.test/o.png" message="Adding a table" />,
    );
    expect(seen.props["Image"]?.["source"]).toEqual({ uri: "https://x.test/o.png" });
    expect(container.textContent).toContain("Adding a table");
  });

  it("glides on the fast step, and jumps under reduced motion", () => {
    const { rerender } = render(<LiveCursor name="Omar" x={0} y={0} />);
    seen.sets = [];
    rerender(<LiveCursor name="Omar" x={10} y={20} isIdle />);
    expect(seen.sets).toContainEqual(expect.objectContaining({ to: 10 }));
    expect(seen.sets).toContainEqual(expect.objectContaining({ to: 0.4 }));
    seen.reduced = true;
    seen.sets = [];
    rerender(<LiveCursor name="Omar" x={30} y={40} />);
    expect(seen.sets).toEqual([30, 40, 1]);
  });

  it("starts faded when idle", () => {
    render(<LiveCursor name="Grace" x={0} y={0} isIdle />);
    const [, animated] = (seen.props["Animated.View"] ?? {})["style"] as [
      unknown,
      Record<string, unknown>,
    ];
    expect(animated["opacity"]).toBe(0.4);
  });
});
