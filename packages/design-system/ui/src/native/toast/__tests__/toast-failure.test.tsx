/**
 * Stackra file contract:
 * Purpose: proves the native `toast.failure` and its `FailureToastItem`: the toast is the house ToastItem in the danger
 *          tone with the error list's words for the error's kind in the reader's language; its next step is the action,
 *          handed to `onStep`, only when `onStep` is given and the kind has a step; a step lengthens the default time
 *          as any action does, a timeout of 0 keeps it, and `onClose` is HeroUI Native's `onHide`.
 * Boundary: React Native does not render in vitest, so heroui-native's provider and manager and the ToastItem are
 *           recording stand-ins; the shown toast's component is called as HeroUI Native would call it.
 * Runtime: node
 * Governing contract: ADR 0312; ADR 0022 (test placement); STA-3746 (one error list).
 */
// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { isValidElement, type ReactElement, type ReactNode } from "react";

import { toast } from "#native/toast/toast";
import { toastBridge } from "#native/toast/toast-bridge";
import { ToastProvider } from "#native/toast/toast-provider";

const heroui = vi.hoisted(() => ({
  manager: { show: vi.fn((_options: unknown) => "id"), hide: vi.fn((_ids?: unknown) => undefined) },
  item: {} as Record<string, unknown>,
}));

vi.mock("heroui-native", async () => {
  const { createElement } = await import("react");
  return {
    ToastProvider: (props: Record<string, unknown>) =>
      createElement("div", null, props["children"] as ReactNode),
    useToast: () => ({ toast: heroui.manager, isToastVisible: false }),
  };
});
vi.mock("react-native", async () => {
  const { createElement } = await import("react");
  return {
    View: (props: Record<string, unknown>) =>
      createElement("div", null, props["children"] as ReactNode),
  };
});
vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
vi.mock("#native/toast/toast-item", () => ({
  ToastItem: (props: Record<string, unknown>) => {
    heroui.item = props;
    return null;
  },
}));

/** The options the manager's `show` was last called with. */
const lastShown = (): Record<string, unknown> =>
  (heroui.manager.show.mock.lastCall?.[0] ?? {}) as Record<string, unknown>;

/** Renders the shown toast's component, as HeroUI Native would, and gives what reached the ToastItem. */
const shownItem = (): Record<string, unknown> => {
  const component = lastShown()["component"] as (props: object) => ReactElement;
  const element = component({ id: "x", hide: vi.fn() });
  expect(isValidElement(element)).toBe(true);
  render(element);
  return heroui.item;
};

describe("toast.failure (native)", () => {
  beforeEach(() => {
    toastBridge.disconnect();
    toastBridge.hide("all");
    heroui.manager.show.mockClear();
    heroui.item = {};
  });

  it("shows the kind's words in the danger tone, without an action unless the app gives a step", () => {
    render(<ToastProvider dismissLabel="Dismiss" />);
    toast.failure(new TypeError("Network request failed"));
    expect(lastShown()).not.toHaveProperty("duration");
    expect(shownItem()).toMatchObject({
      tone: "danger",
      title: "Cannot reach the server",
      description: "Check the network connection, then try again.",
      dismissLabel: "Dismiss",
    });
    expect(heroui.item["action"]).toBeUndefined();
  });

  it("offers the next step, handed to onStep, and lengthens the default time", () => {
    render(<ToastProvider dismissLabel="Dismiss" />);
    const onStep = vi.fn();
    toast.failure({ status: 401 }, { onStep });
    expect(lastShown()["duration"]).toBe(8000);
    const action = shownItem()["action"] as { label: string; onPress: () => void };
    expect(action.label).toBe("Sign in again");
    action.onPress();
    expect(onStep).toHaveBeenCalledExactlyOnceWith("sign-in");
  });

  it("offers no step for a kind with nothing to do, keeps a timeout of 0 and hands onClose on", () => {
    render(<ToastProvider dismissLabel="Dismiss" />);
    const onClose = vi.fn();
    toast.failure({ code: "forbidden" }, { onStep: vi.fn(), timeout: 0, onClose });
    expect(lastShown()["duration"]).toBe("persistent");
    expect(lastShown()["onHide"]).toBe(onClose);
    expect(shownItem()).toMatchObject({ title: "You do not have access" });
    expect(heroui.item["action"]).toBeUndefined();
  });
});
