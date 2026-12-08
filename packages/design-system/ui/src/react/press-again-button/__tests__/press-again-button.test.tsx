/**
 * Stackra file contract:
 * Purpose: proves the web PressAgainButton: the first press arms it and says so (label and polite status), the second
 *          press within the time confirms once and turns it back; it resets after four seconds (or its own `timeout`),
 *          so a later press arms again; Escape and leaving it disarm it; a confirm's promise keeps it busy until it
 *          settles; and the Button's own props pass through.
 * Boundary: jsdom with real HeroUI and React Aria; the clock is fake where time matters.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3049 (press again within four seconds).
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import { PressAgainButton } from "#react/press-again-button/press-again-button";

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

const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => act(() => button(name).click());

describe("PressAgainButton (web)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("arms on the first press, says so, and confirms once on the second", () => {
    const onConfirm = vi.fn();
    render(<PressAgainButton onConfirm={onConfirm}>Discard</PressAgainButton>);
    press("Discard");
    expect(onConfirm).not.toHaveBeenCalled();
    expect(button("Press again to confirm").getAttribute("data-armed")).toBe("true");
    expect(screen.getByRole("status").textContent).toBe("Press again to confirm");
    press("Press again to confirm");
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(button("Discard").getAttribute("data-armed")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("resets after four seconds, so a later press arms again instead of confirming", () => {
    vi.useFakeTimers();
    const onConfirm = vi.fn();
    render(
      <PressAgainButton onConfirm={onConfirm} armedLabel="Press again to discard">
        Discard
      </PressAgainButton>,
    );
    press("Discard");
    act(() => {
      vi.advanceTimersByTime(3999);
    });
    expect(button("Press again to discard")).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(button("Discard")).toBeTruthy();
    press("Discard");
    expect(onConfirm).not.toHaveBeenCalled();
    expect(button("Press again to discard")).toBeTruthy();
  });

  it("takes its own time to stay armed", () => {
    vi.useFakeTimers();
    render(<PressAgainButton timeout={1000}>Discard</PressAgainButton>);
    press("Discard");
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(button("Discard")).toBeTruthy();
  });

  it("disarms on Escape and when focus leaves it", () => {
    const onConfirm = vi.fn();
    render(<PressAgainButton onConfirm={onConfirm}>Discard</PressAgainButton>);
    press("Discard");
    fireEvent.keyDown(button("Press again to confirm"), { key: "Escape" });
    expect(button("Discard")).toBeTruthy();
    press("Discard");
    act(() => {
      fireEvent.blur(button("Press again to confirm"));
    });
    expect(button("Discard")).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("stays busy while a confirm's promise runs, refusing presses", async () => {
    const work = deferred();
    const onConfirm = vi.fn(() => work.promise);
    render(<PressAgainButton onConfirm={onConfirm}>Discard</PressAgainButton>);
    press("Discard");
    press("Press again to confirm");
    expect(button("Discard").hasAttribute("data-pending")).toBe(true);
    press("Discard");
    expect(button("Discard").getAttribute("data-armed")).toBeNull();
    await act(async () => work.resolve());
    expect(button("Discard").hasAttribute("data-pending")).toBe(false);
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("shows the busy state the caller sets", () => {
    render(<PressAgainButton isLoading>Discard</PressAgainButton>);
    expect(button("Discard").hasAttribute("data-pending")).toBe(true);
  });

  it("passes the Button's own props through", () => {
    render(
      <PressAgainButton variant="danger-soft" className="mine" data-testid="discard">
        Discard
      </PressAgainButton>,
    );
    const element = screen.getByTestId("discard");
    expect(element.className).toContain("mine");
    expect(element.className).toContain("button--danger-soft");
  });
});
