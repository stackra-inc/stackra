/**
 * Stackra file contract:
 * Purpose: proves the native PressAgainButton: the first press arms it, renames it and tells VoiceOver and TalkBack;
 *          the second press within the time confirms once; it resets after four seconds (or its own `timeout`); a
 *          confirm's promise keeps it busy until it settles; and the Button's own props pass through.
 * Boundary: React Native does not render in vitest, so react-native and the house Button are recording stand-ins;
 *           what reaches the Button is checked.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3049 (press again within four seconds).
 */
// @vitest-environment jsdom
import { act, render } from "@testing-library/react";

import { PressAgainButton } from "#native/press-again-button/press-again-button";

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
  button: {} as Record<string, unknown>,
  announced: [] as string[],
}));

vi.mock("react-native", () => ({
  AccessibilityInfo: { announceForAccessibility: (text: string) => state.announced.push(text) },
}));
vi.mock("#native/button/button", () => ({
  Button: (props: Record<string, unknown>) => {
    state.button = props;
    return null;
  },
}));

const press = () => act(() => (state.button["onPress"] as () => void)());

describe("PressAgainButton (native)", () => {
  afterEach(() => {
    vi.useRealTimers();
    state.announced = [];
  });

  it("arms on the first press, says so, and confirms once on the second", () => {
    const onConfirm = vi.fn();
    render(<PressAgainButton onConfirm={onConfirm}>Discard</PressAgainButton>);
    expect(state.button["children"]).toBe("Discard");
    press();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(state.button["children"]).toBe("Press again to confirm");
    expect(state.announced).toEqual(["Press again to confirm"]);
    press();
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(state.button["children"]).toBe("Discard");
  });

  it("resets after four seconds, or its own time", () => {
    vi.useFakeTimers();
    const onConfirm = vi.fn();
    const { unmount } = render(
      <PressAgainButton armedLabel="Press again to discard" onConfirm={onConfirm}>
        Discard
      </PressAgainButton>,
    );
    press();
    act(() => {
      vi.advanceTimersByTime(3999);
    });
    expect(state.button["children"]).toBe("Press again to discard");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(state.button["children"]).toBe("Discard");
    press();
    expect(onConfirm).not.toHaveBeenCalled();
    unmount();
    render(<PressAgainButton timeout={1000}>Discard</PressAgainButton>);
    press();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(state.button["children"]).toBe("Discard");
  });

  it("stays busy while a confirm's promise runs", async () => {
    const work = deferred();
    const onConfirm = () => work.promise;
    render(<PressAgainButton onConfirm={onConfirm}>Discard</PressAgainButton>);
    expect(state.button["isLoading"]).toBe(false);
    press();
    press();
    expect(state.button["isLoading"]).toBe(true);
    await act(async () => work.resolve());
    expect(state.button["isLoading"]).toBe(false);
  });

  it("passes the Button's own props through, and the caller's busy state", () => {
    render(
      <PressAgainButton variant="danger-soft" size="sm" isLoading>
        Discard
      </PressAgainButton>,
    );
    expect(state.button).toMatchObject({ variant: "danger-soft", size: "sm", isLoading: true });
  });
});
