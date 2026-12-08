/**
 * Stackra file contract:
 * Purpose: proves the native SuccessState closes itself through `onFinish` after its countdown only when nothing
 *          failed, announces the countdown once when it starts, holds it while the app is in the background, stops it
 *          for good on a touch in the step or Keep open, and keeps failures and their reasons on screen.
 * Boundary: React Native and the house parts do not run in vitest, so they are recording stand-ins that render plain
 *           DOM; `AppState.currentState` and the announcer are stubbed; fake timers.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3747.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import { SuccessState } from "#native/success-state/success-state";

/** What the stand-ins were handed, and the app state the countdown reads. */
const app = vi.hoisted(() => ({ state: "active", said: [] as string[] }));

vi.mock("react-native", async () => {
  const { createElement } = await import("react");
  return {
    AccessibilityInfo: { announceForAccessibility: (text: string) => app.said.push(text) },
    AppState: {
      get currentState() {
        return app.state;
      },
    },
    View: (props: Record<string, unknown>) =>
      createElement(
        "div",
        {
          "aria-label": props["accessibilityLabel"],
          "aria-hidden": props["accessibilityElementsHidden"] === true ? "true" : undefined,
          onTouchStart: props["onTouchStart"],
        },
        props["children"] as never,
      ),
  };
});
vi.mock("#native/text/text", async () => (await import("#testing/fakes/text-dom")).textDom);
vi.mock("#native/heading/heading", async () => {
  const { createElement } = await import("react");
  return {
    Heading: (props: { children?: unknown }) => createElement("h3", {}, props.children as never),
  };
});
vi.mock("#native/icon/icon", async () => {
  const { createElement } = await import("react");
  return {
    Icon: (props: { label?: string }) =>
      props.label ? createElement("span", { role: "img", "aria-label": props.label }) : null,
  };
});
vi.mock("#native/kpi-group/kpi-group", async () => {
  const { createElement } = await import("react");
  return {
    KpiGroup: (props: { label: string; children?: unknown }) =>
      createElement("div", { role: "group", "aria-label": props.label }, props.children as never),
  };
});
vi.mock("#native/stat/stat", async () => {
  const { createElement } = await import("react");
  return {
    Stat: (props: { label: string; value: number }) =>
      createElement("div", {}, `${props.label}: ${props.value}`),
  };
});
vi.mock("#native/link/link", async () => {
  const { createElement } = await import("react");
  return {
    Link: (props: { href: string; children?: unknown }) =>
      createElement("a", { href: props.href }, props.children as never),
  };
});
vi.mock("#native/button/button", async () => {
  const { createElement } = await import("react");
  return {
    Button: (props: { children?: unknown; onPress?: () => void }) =>
      createElement("button", { type: "button", onClick: props.onPress }, props.children as never),
  };
});

const ANNOUNCED = "This closes on its own in 10 seconds. Press Keep open to stay.";

describe("SuccessState (native)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    app.state = "active";
    app.said.length = 0;
  });

  afterEach(() => vi.useRealTimers());

  it("announces the countdown once and closes when it ends", () => {
    const onFinish = vi.fn();
    render(
      <SuccessState title="12 contacts imported" counts={{ created: 12 }} onFinish={onFinish} />,
    );
    expect(screen.getByRole("img", { name: "Done" })).toBeTruthy();
    expect(screen.getByText("Created: 12")).toBeTruthy();
    expect(screen.getByText("Closes in 10 s")).toBeTruthy();
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.getByText("Closes in 6 s")).toBeTruthy();
    act(() => vi.advanceTimersByTime(6000));
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(app.said).toEqual([ANNOUNCED]);
  });

  it("holds the countdown while the app is in the background", () => {
    app.state = "background";
    render(<SuccessState title="Saved" onFinish={vi.fn()} />);
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByText("Closes in 10 s")).toBeTruthy();
    app.state = "active";
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByText("Closes in 8 s")).toBeTruthy();
  });

  it("stops for good on a touch in the step and on Keep open", async () => {
    const touched = vi.fn();
    const { container, unmount } = render(<SuccessState title="Saved" onFinish={touched} />);
    fireEvent.touchStart(container.firstElementChild as Element);
    expect(screen.queryByText(/Closes in/)).toBeNull();
    act(() => vi.advanceTimersByTime(20_000));
    expect(touched).not.toHaveBeenCalled();
    unmount();
    const kept = vi.fn();
    render(<SuccessState title="Saved" onFinish={kept} />);
    await act(async () => screen.getByRole("button", { name: "Keep open" }).click());
    act(() => vi.advanceTimersByTime(20_000));
    expect(kept).not.toHaveBeenCalled();
  });

  it("never closes itself when something failed, and keeps the reasons on screen", () => {
    const onFinish = vi.fn();
    render(
      <SuccessState
        title="Nothing imported"
        counts={{ failed: 1 }}
        failures={[{ id: "row-2", label: "Row 2", reason: "The email is missing." }]}
        onFinish={onFinish}
      />,
    );
    expect(screen.getByRole("img", { name: "Not done" })).toBeTruthy();
    expect(screen.getByText("The email is missing.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Keep open" })).toBeNull();
    act(() => vi.advanceTimersByTime(30_000));
    expect(onFinish).not.toHaveBeenCalled();
    expect(app.said).toEqual([]);
  });
});
