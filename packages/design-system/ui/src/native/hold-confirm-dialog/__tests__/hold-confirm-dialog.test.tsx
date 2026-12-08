/**
 * Stackra file contract:
 * Purpose: proves the native HoldConfirmDialog: an `alertdialog` with the danger icon, the question and what is lost;
 *          the hold cannot start until the typed name matches, and VoiceOver and TalkBack are told when it unlocks;
 *          holding for the whole time confirms once and closes, and the fill runs over the same time; letting go
 *          early runs nothing and empties the fill; with `reason` the hold refuses to start until the reason passes;
 *          a confirm's promise keeps it busy and the back button cannot close it meanwhile.
 * Boundary: React Native does not render in vitest, so react-native, heroui-native, Reanimated, the Button, the icon
 *           slot, the Text, the TextField and the TextArea are recording stand-ins; what reaches them is checked, on a
 *           fake clock.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3049 (type the name and hold).
 */
// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

import { HoldConfirmDialog } from "#native/hold-confirm-dialog/hold-confirm-dialog";
import type { HoldConfirmDialogProps } from "#native/hold-confirm-dialog/hold-confirm-dialog.props";

/** A promise the test settles by hand. */
function deferred(): {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
  readonly reject: () => void;
} {
  const handles: { resolve?: () => void; reject?: () => void } = {};
  const promise = new Promise<void>((resolve, reject) => {
    handles.resolve = resolve;
    handles.reject = () => reject(new Error("refused"));
  });
  return { promise, resolve: () => handles.resolve?.(), reject: () => handles.reject?.() };
}

const state = vi.hoisted(() => ({
  root: {} as Record<string, unknown>,
  content: {} as Record<string, unknown>,
  buttons: [] as Record<string, unknown>[],
  field: {} as Record<string, unknown>,
  area: undefined as Record<string, unknown> | undefined,
  icons: [] as unknown[],
  announced: [] as string[],
  fills: [] as unknown[],
}));

vi.mock("react-native", async () => {
  const { createElement } = await import("react");
  return {
    View: (props: Record<string, unknown>) =>
      createElement("div", null, props["children"] as ReactNode),
    AccessibilityInfo: { announceForAccessibility: (text: string) => state.announced.push(text) },
  };
});
vi.mock("lucide-react-native", async () => {
  const { createElement } = await import("react");
  return {
    LucideProvider: (props: Record<string, unknown>) =>
      createElement("span", null, props["children"] as ReactNode),
  };
});
vi.mock("react-native-reanimated", async () => {
  const { useRef } = await import("react");
  return {
    default: { View: () => null },
    Easing: { linear: "linear" },
    useSharedValue: (initial: unknown) => {
      const ref = useRef({ value: initial });
      return {
        get: () => ref.current.value,
        set: (next: unknown) => {
          state.fills.push(next);
          ref.current.value = next;
        },
      };
    },
    useAnimatedStyle: (style: () => unknown) => style,
    withTiming: (to: number, config: Record<string, unknown>) => ({ to, ...config }),
  };
});
vi.mock("heroui-native", async () => {
  const { createElement } = await import("react");
  const text = (tag: string) => (props: Record<string, unknown>) =>
    createElement(tag, null, props["children"] as ReactNode);
  const Dialog = Object.assign(
    (props: Record<string, unknown>) => {
      state.root = props;
      return props["isOpen"] ? createElement("div", null, props["children"] as ReactNode) : null;
    },
    {
      Portal: (props: Record<string, unknown>) =>
        createElement("div", null, props["children"] as ReactNode),
      Overlay: () => null,
      Content: (props: Record<string, unknown>) => {
        state.content = props;
        return createElement("div", { "data-testid": "content" }, props["children"] as ReactNode);
      },
      Title: text("h2"),
      Description: text("p"),
    },
  );
  return { Dialog, useThemeColor: (colour: string) => `colour:${colour}` };
});
vi.mock("#native/button/button", () => ({
  Button: (props: Record<string, unknown>) => {
    state.buttons.push(props);
    return null;
  },
}));
vi.mock("#native/slot-icon/slot-icon", () => ({
  SlotIcon: ({ icon }: { readonly icon?: unknown }) => {
    state.icons.push(icon);
    return null;
  },
}));
vi.mock("#native/text/text", async () => {
  const { createElement } = await import("react");
  return {
    Text: (props: Record<string, unknown>) =>
      createElement("p", null, props["children"] as ReactNode),
  };
});
vi.mock("#native/text-field/text-field", () => ({
  TextField: (props: Record<string, unknown>) => {
    state.field = props;
    return null;
  },
}));
vi.mock("#native/text-area/text-area", () => ({
  TextArea: (props: Record<string, unknown>) => {
    state.area = props;
    return null;
  },
}));

const ui = (props: Partial<HoldConfirmDialogProps> = {}) => (
  <HoldConfirmDialog
    title="Delete the project Acme?"
    description="Its orders are deleted for good."
    name="Acme"
    confirmLabel="Delete project"
    defaultOpen
    {...props}
  />
);

// oxlint-disable-next-line unicorn/prefer-array-find -- reason: findLast is ES2023 and the base lib is ES2022
const lastButton = (label: string) => state.buttons.filter((p) => p["children"] === label).at(-1);
const hold = () => lastButton("Delete project") ?? {};
const typeName = (text: string) =>
  act(() => (state.field["onChange"] as (v: string) => void)(text));
const pressIn = () => act(() => (hold()["onPressIn"] as () => void)());
const pressOut = () => act(() => (hold()["onPressOut"] as () => void)());
const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

describe("HoldConfirmDialog (native)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    state.buttons = [];
    state.icons = [];
    state.announced = [];
    state.fills = [];
    state.area = undefined;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("is an alertdialog with the danger icon, the question and what is lost", () => {
    render(ui());
    expect(state.content).toMatchObject({ role: "alertdialog", isSwipeable: false });
    expect(state.icons).toContain("circle-alert");
    expect(screen.getByRole("heading", { name: "Delete the project Acme?" })).toBeTruthy();
    expect(screen.getByText("Its orders are deleted for good.")).toBeTruthy();
    expect(state.field).toMatchObject({ label: "Type “Acme” to confirm", ai: false });
    expect(hold()).toMatchObject({
      variant: "danger",
      accessibilityHint: "Press and hold until the button fills.",
    });
    expect(state.area).toBeUndefined();
  });

  it("cannot start the hold until the typed name matches, and says when it unlocks", () => {
    const onConfirm = vi.fn();
    render(ui({ onConfirm }));
    expect(hold()["isDisabled"]).toBe(true);
    expect(screen.getByText("Type the name to unlock the button.")).toBeTruthy();
    pressIn();
    advance(2000);
    expect(onConfirm).not.toHaveBeenCalled();
    typeName("  ACME ");
    expect(hold()["isDisabled"]).toBe(false);
    expect(state.announced).toEqual(["Now press and hold the button until it fills."]);
  });

  it("confirms once the hold runs its whole time, fills over that time, and closes", () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(ui({ onConfirm, onOpenChange }));
    typeName("Acme");
    pressIn();
    expect(state.fills.at(-1)).toMatchObject({ to: 1, duration: 1500, easing: "linear" });
    advance(1499);
    expect(onConfirm).not.toHaveBeenCalled();
    advance(1);
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith(undefined);
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.queryByTestId("content")).toBeNull();
  });

  it("runs nothing and empties the fill when let go early", () => {
    const onConfirm = vi.fn();
    render(ui({ onConfirm, holdDuration: 1000 }));
    typeName("Acme");
    pressIn();
    advance(600);
    pressOut();
    expect(state.fills.at(-1)).toBe(0);
    advance(2000);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("refuses to start the hold until the reason passes, then hands it on trimmed", () => {
    const onConfirm = vi.fn();
    render(ui({ onConfirm, reason: {} }));
    typeName("Acme");
    pressIn();
    advance(2000);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(state.area).toMatchObject({ isInvalid: true, errorMessage: "Give a reason." });
    act(() => {
      if (state.area === undefined) throw new Error("no reason field");
      (state.area["onChange"] as (v: string) => void)("  Duplicate project ");
    });
    pressIn();
    advance(1500);
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith("Duplicate project");
  });

  it("stays busy while the confirm's promise runs, and the back button cannot close it", async () => {
    const work = deferred();
    const onConfirm = () => work.promise;
    const onCancel = vi.fn();
    render(ui({ onConfirm, onCancel }));
    typeName("Acme");
    pressIn();
    advance(1500);
    expect(hold()["isLoading"]).toBe(true);
    expect(lastButton("Cancel")).toMatchObject({ isDisabled: true });
    act(() => (state.root["onOpenChange"] as (next: boolean) => void)(false));
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByTestId("content")).toBeTruthy();
    await act(async () => work.resolve());
    expect(screen.queryByTestId("content")).toBeNull();
  });
});
