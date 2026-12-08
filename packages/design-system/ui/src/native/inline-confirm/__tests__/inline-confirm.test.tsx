/**
 * Stackra file contract:
 * Purpose: proves the native InlineConfirm: nothing while closed; a panel announced as a modal `alertdialog` over a
 *          dimmed layer, with the question as its heading and its line; VoiceOver and TalkBack are told the question;
 *          confirm and cancel call their handlers; the back button cancels the question and is reported handled, and
 *          lets go once it closes; a confirm's promise keeps it busy and refuses to cancel until it settles.
 * Boundary: React Native does not render in vitest, so react-native, heroui-native's `cn`, the Button, the Heading and
 *           the Text are recording stand-ins that render plain DOM; what reaches them is checked.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3049 (a confirm inside the drawer).
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

import { InlineConfirm } from "#native/inline-confirm/inline-confirm";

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
  views: [] as Record<string, unknown>[],
  buttons: [] as Record<string, unknown>[],
  announced: [] as string[],
  back: [] as (() => boolean)[],
}));

vi.mock("react-native", async () => {
  const { createElement } = await import("react");
  return {
    View: (props: Record<string, unknown>) => {
      state.views.push(props);
      return createElement("div", null, props["children"] as ReactNode);
    },
    AccessibilityInfo: { announceForAccessibility: (text: string) => state.announced.push(text) },
    BackHandler: {
      addEventListener: (_event: string, handler: () => boolean) => {
        state.back.push(handler);
        return { remove: () => (state.back = state.back.filter((other) => other !== handler)) };
      },
    },
  };
});
vi.mock("heroui-native", () => ({
  cn: (...names: unknown[]) => names.filter(Boolean).join(" "),
}));
vi.mock("#native/button/button", async () => {
  const { createElement } = await import("react");
  return {
    Button: (props: Record<string, unknown>) => {
      state.buttons.push(props);
      return createElement(
        "button",
        { type: "button", onClick: props["onPress"] as () => void },
        props["children"] as ReactNode,
      );
    },
  };
});
vi.mock("#native/heading/heading", async () => {
  const { createElement } = await import("react");
  return {
    Heading: (props: Record<string, unknown>) =>
      createElement("h2", null, props["children"] as ReactNode),
  };
});
vi.mock("#native/text/text", async () => {
  const { createElement } = await import("react");
  return {
    Text: (props: Record<string, unknown>) =>
      createElement("p", null, props["children"] as ReactNode),
  };
});

const lastButton = (label: string) =>
  // oxlint-disable-next-line unicorn/prefer-array-find -- reason: findLast is ES2023 and the base lib is ES2022
  state.buttons.filter((props) => props["children"] === label).at(-1);

describe("InlineConfirm (native)", () => {
  beforeEach(() => {
    state.views = [];
    state.buttons = [];
    state.announced = [];
    state.back = [];
  });

  it("draws nothing while closed", () => {
    render(<InlineConfirm isOpen={false} title="Discard your changes?" confirmLabel="Discard" />);
    expect(screen.queryByRole("heading")).toBeNull();
    expect(state.back).toHaveLength(0);
  });

  it("is a modal alertdialog over a dimmed layer, and tells the screen reader its question", () => {
    render(
      <InlineConfirm
        isOpen
        title="Discard your changes?"
        description="Your edits are lost."
        confirmLabel="Discard"
      />,
    );
    expect(String(state.views[0]?.["className"])).toContain("absolute inset-0");
    expect(state.views[1]).toMatchObject({ role: "alertdialog", accessibilityViewIsModal: true });
    expect(screen.getByRole("heading", { name: "Discard your changes?" })).toBeTruthy();
    expect(screen.getByText("Your edits are lost.")).toBeTruthy();
    expect(state.announced).toEqual(["Discard your changes?"]);
    expect(lastButton("Cancel")).toMatchObject({ variant: "secondary" });
    expect(lastButton("Discard")).toMatchObject({ variant: "danger" });
  });

  it("confirms and cancels through its buttons", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <InlineConfirm
        isOpen
        title="Discard your changes?"
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        tone="default"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    expect(lastButton("Discard")).toMatchObject({ variant: "primary" });
    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(onCancel).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("cancels on the back button, reports it handled, and lets go once closed", () => {
    const onCancel = vi.fn();
    const { rerender } = render(
      <InlineConfirm
        isOpen
        title="Discard your changes?"
        confirmLabel="Discard"
        onCancel={onCancel}
      />,
    );
    expect(state.back).toHaveLength(1);
    let handled = false;
    act(() => {
      handled = state.back[0]?.() ?? false;
    });
    expect(handled).toBe(true);
    expect(onCancel).toHaveBeenCalledOnce();
    rerender(
      <InlineConfirm
        isOpen={false}
        title="Discard your changes?"
        confirmLabel="Discard"
        onCancel={onCancel}
      />,
    );
    expect(state.back).toHaveLength(0);
  });

  it("stays busy while a confirm's promise runs and refuses to cancel", async () => {
    const work = deferred();
    const onConfirm = () => work.promise;
    const onCancel = vi.fn();
    render(
      <InlineConfirm
        isOpen
        title="Discard your changes?"
        confirmLabel="Discard"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(lastButton("Discard")).toMatchObject({ isLoading: true });
    expect(lastButton("Cancel")).toMatchObject({ isDisabled: true });
    act(() => {
      state.back[0]?.();
    });
    expect(onCancel).not.toHaveBeenCalled();
    await act(async () => work.resolve());
    expect(lastButton("Discard")).toMatchObject({ isLoading: false });
  });
});
