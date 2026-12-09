/**
 * Stackra file contract:
 * Purpose: proves the native `AssistantMark` names itself only when labelled, flattens its spark to a bar on error and pulses it while working
 *          unless motion is reduced; and that a product's own mark set once on a `AssistantIdentityProvider` is drawn by every assistant part below
 *          it, that a mark's own `mark` wins and a function mark is given its side and state, and that the product's
 *          square keeps the names, its size and Yoga's left-to-right direction.
 * Boundary: React Native does not render in vitest: react-native, reanimated, react-native-svg, uniwind and the house
 *           leaf components are replaced by recording stand-ins; what reaches them is checked.
 * Runtime: node
 * Governing contract: ADR 0507; STA-3811 (a product's own mark); ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";

import { AiMark } from "#native/ai-mark/ai-mark";
import { AssistantMark } from "#native/assistant-mark/assistant-mark";
import { AssistantMarker } from "#native/assistant-marker/assistant-marker";
import { AssistantIdentityProvider } from "#react/hooks/assistant-identity-provider";

const seen = vi.hoisted(() => ({
  props: {} as Record<string, Record<string, unknown>>,
  reduced: false,
  sets: [] as unknown[],
}));

/** A recording stand-in: keeps its last props and renders a DOM element with its children. */
const stand = vi.hoisted(() => (name: string, tag = "div") => async () => {
  const { createElement } = await import("react");
  return (props: Record<string, unknown>) => {
    seen.props[name] = props;
    if (typeof props["testID"] === "string") seen.props[props["testID"]] = props;
    const press = props["onPress"] as (() => void) | undefined;
    return createElement(
      press ? "button" : tag,
      {
        "data-testid": (props["testID"] as string | undefined) ?? name,
        ...(press ? { onClick: () => press() } : {}),
      },
      props["children"] as never,
    );
  };
});

vi.mock("react-native", async () => ({
  View: await stand("View")(),
  Pressable: await stand("Pressable")(),
  StyleSheet: { absoluteFill: {} },
}));
vi.mock("react-native-reanimated", async () => ({
  default: { View: await stand("Animated.View")() },
  cancelAnimation: () => undefined,
  Easing: { linear: "linear", cubic: "cubic", inOut: (easing: unknown) => easing },
  useAnimatedStyle: (worklet: () => unknown) => worklet(),
  useReducedMotion: () => seen.reduced,
  useSharedValue: (initial: number) => ({
    get: () => initial,
    set: (next: unknown) => seen.sets.push(next),
  }),
  withRepeat: (animation: unknown) => animation,
  withTiming: (to: number) => ({ to }),
}));
vi.mock("react-native-svg", async () => ({
  default: await stand("Svg")(),
  Path: await stand("Path")(),
}));
vi.mock("uniwind", () => ({ useCSSVariable: (names: string[]) => names.map(() => "#00a8a4") }));
vi.mock("#native/design-system-provider/use-design-system", () => ({
  useDesignSystem: () => ({ locale: "en", direction: "ltr" }),
}));
vi.mock("#native/text/text", async () => ({ Text: await stand("Text", "span")() }));
vi.mock("#native/button/button", async () => {
  const { createElement } = await import("react");
  return {
    Button: (props: Record<string, unknown>) =>
      createElement(
        "button",
        {
          type: "button",
          onClick: () => (props["onPress"] as (() => void) | undefined)?.(),
          disabled: props["isDisabled"] === true,
        },
        props["children"] as never,
      ),
  };
});
vi.mock("#native/shimmer/shimmer", async () => ({ Shimmer: await stand("Shimmer", "span")() }));
vi.mock("#native/scroll-area/svg-gradient", async () => ({
  SvgGradient: await stand("SvgGradient")(),
}));
vi.mock("#native/menu/menu", async () => ({ Menu: await stand("Menu")() }));
vi.mock("#native/chat-message/chat-message", async () => ({
  ChatMessage: await stand("ChatMessage")(),
}));
vi.mock("#native/prompt-input/prompt-input", async () => ({
  PromptInput: await stand("PromptInput")(),
}));
vi.mock("#native/drawer/drawer", async () => ({
  Drawer: Object.assign(await stand("Drawer")(), {
    Header: await stand("Drawer.Header")(),
    Title: await stand("Drawer.Title")(),
    Description: await stand("Drawer.Description")(),
    Body: await stand("Drawer.Body")(),
    Footer: await stand("Drawer.Footer")(),
  }),
}));
vi.mock("heroui-native", async () => {
  const { createElement } = await import("react");
  const field = (tag: string) => (props: Record<string, unknown>) => {
    seen.props[tag] = props;
    return createElement(tag, {
      "data-testid": tag,
      value: props["value"] as string,
      onChange: (event: { target: { value: string } }) =>
        (props["onChangeText"] as (text: string) => void)(event.target.value),
    });
  };
  return {
    TextField: await stand("HeroTextField")(),
    Label: await stand("HeroLabel", "span")(),
    Input: field("input"),
    TextArea: field("textarea"),
  };
});

beforeEach(() => {
  seen.props = {};
  seen.reduced = false;
  seen.sets = [];
});

describe("AssistantMark (native)", () => {
  it("is an image named by its label, else hidden from assistive technology", () => {
    render(<AssistantMark label="AI" />);
    expect(seen.props["View"]).toMatchObject({
      accessibilityRole: "image",
      accessibilityLabel: "AI",
    });
    render(<AssistantMark size="lg" />);
    expect(seen.props["View"]).toMatchObject({
      accessibilityElementsHidden: true,
      style: { width: 28 },
    });
    expect(screen.getAllByTestId("assistant-mark")).toHaveLength(2);
  });

  it("flattens the spark to a bar on error", () => {
    render(<AssistantMark status="error" />);
    expect(String(seen.props["Path"]?.["d"])).toBe("M14 22.5H34V25.5H14Z");
  });

  it("pulses while working, and keeps still under reduced motion", () => {
    render(<AssistantMark status="working" />);
    expect(seen.sets.length).toBeGreaterThan(0);
    seen.sets = [];
    seen.reduced = true;
    render(<AssistantMark status="working" />);
    expect(seen.sets).toEqual([]);
  });

  it("draws a product's mark, set once, in every assistant part below the provider", () => {
    render(
      <AssistantIdentityProvider mark={<i data-testid="product-tile" />}>
        <AssistantMark label="Assistant" size="lg" />
        <AiMark kind="changed" label="Changed by your assistant" />
        <AssistantMarker />
      </AssistantIdentityProvider>,
    );
    expect(screen.getAllByTestId("product-tile")).toHaveLength(3);
    expect(seen.props["Svg"]).toBeUndefined();
    expect(screen.getByText("Made with AI")).toBeTruthy();
  });

  it("lets a mark's own `mark` win, and gives a function mark its side and state, without the pulse", () => {
    const draw = vi.fn(() => <i data-testid="own-tile" />);
    render(
      <AssistantIdentityProvider mark={<i data-testid="product-tile" />}>
        <AssistantMark mark={draw} status="working" size="lg" />
      </AssistantIdentityProvider>,
    );
    expect(screen.getByTestId("own-tile")).toBeTruthy();
    expect(screen.queryByTestId("product-tile")).toBeNull();
    expect(draw).toHaveBeenCalledWith({ side: 28, status: "working" });
    expect(seen.sets).toEqual([]);
  });

  it("names the product's square or hides it, and keeps it left to right at its size", () => {
    render(
      <AssistantIdentityProvider mark={<i data-testid="product-tile" />}>
        <AssistantMark label="Assistant" size="sm" />
      </AssistantIdentityProvider>,
    );
    expect(seen.props["assistant-mark"]).toMatchObject({
      accessibilityRole: "image",
      accessibilityLabel: "Assistant",
      style: { width: 16, height: 16, direction: "ltr" },
    });
    render(
      <AssistantIdentityProvider mark={<i data-testid="product-tile" />}>
        <AssistantMark />
      </AssistantIdentityProvider>,
    );
    expect(seen.props["assistant-mark"]).toMatchObject({
      accessibilityElementsHidden: true,
      importantForAccessibility: "no-hide-descendants",
      style: { width: 20, height: 20, direction: "ltr" },
    });
  });
});
