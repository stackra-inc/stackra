/**
 * Stackra file contract:
 * Purpose: proves the native `AssistantFieldAssist` shows the assistant menu once the field has had focus, runs the chosen action through the slot, and puts the text
 *          in the field only on Accept.
 * Boundary: React Native does not render in vitest: react-native, reanimated, react-native-svg, uniwind and the house
 *           leaf components are replaced by recording stand-ins; what reaches them is checked.
 * Runtime: node
 * Governing contract: ADR 0507; ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import type { AssistantSlot } from "#contracts/types/assistant-slot.type";
import { AssistantFieldAssist } from "#native/assistant-field-assist/assistant-field-assist";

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

/** An assistant slot as the AI module provides it, with a recording runner and panel. */
function slotOf(
  run: AssistantSlot["run"],
  panel: Partial<AssistantSlot["panel"]> = {},
): AssistantSlot {
  return {
    isEnabled: () => true,
    run,
    screenLabel: "Orders",
    panel: { isOpen: false, question: undefined, open: vi.fn(), close: vi.fn(), ...panel },
  };
}

describe("AssistantFieldAssist (native)", () => {
  it("hides the menu until the field has had focus", () => {
    render(
      <AssistantFieldAssist
        slot={slotOf(vi.fn())}
        field="title"
        text="hi"
        onAccept={vi.fn()}
        isShown={false}
      >
        <span>input</span>
      </AssistantFieldAssist>,
    );
    expect(seen.props["Menu"]).toBeUndefined();
  });

  it("runs a text action and accepts its draft", async () => {
    const run = vi.fn(async () => "Hello.");
    const onAccept = vi.fn();
    render(
      <AssistantFieldAssist
        slot={slotOf(run as unknown as AssistantSlot["run"])}
        field="title"
        text="hi"
        onAccept={onAccept}
        isShown
      >
        <span>input</span>
      </AssistantFieldAssist>,
    );
    await act(async () =>
      (seen.props["Menu"]?.["onAction"] as ((id: string) => void) | undefined)?.("rewrite"),
    );
    expect(run).toHaveBeenCalledWith(
      "transform",
      { text: "hi", action: "rewrite", locale: "en", field: "title" },
      expect.any(AbortSignal),
    );
    expect(onAccept).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Accept"));
    expect(onAccept).toHaveBeenCalledWith("Hello.");
  });

  it("offers continue writing as ghost text", async () => {
    const run = vi.fn(async () => " today.");
    const onAccept = vi.fn();
    render(
      <AssistantFieldAssist
        slot={slotOf(run as unknown as AssistantSlot["run"])}
        field="notes"
        text="Ship"
        onAccept={onAccept}
        isShown
        hasContinue
      >
        <span>input</span>
      </AssistantFieldAssist>,
    );
    await act(async () =>
      (seen.props["Menu"]?.["onAction"] as ((id: string) => void) | undefined)?.("continue"),
    );
    fireEvent.click(screen.getByText("Accept"));
    expect(onAccept).toHaveBeenCalledWith("Ship today.");
  });
});
