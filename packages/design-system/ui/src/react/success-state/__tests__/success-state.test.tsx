/**
 * Stackra file contract:
 * Purpose: proves the web SuccessState says what was done with an outcome word on its icon, shows the counts and each
 *          failure with its reason, and closes itself through `onFinish` after its countdown only when nothing failed:
 *          the countdown holds while the tab is hidden, stops for good on Keep open or any press or key in the step,
 *          never starts without `onFinish` or with a length of 0, and a screen reader hears it once, not every second.
 * Boundary: jsdom with real HeroUI and React Aria and fake timers; the tab's visibility is a stubbed
 *           `document.visibilityState`.
 * Runtime: browser
 * Governing contract: ADR 0022 (test placement); STA-3747 (SuccessState tests in Done when).
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import { SuccessState } from "#react/success-state/success-state";

/** The tab's visibility as the countdown reads it. */
let visibility: DocumentVisibilityState = "visible";

const ANNOUNCED = "This closes on its own in 10 seconds. Press Keep open to stay.";

describe("SuccessState (web)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    visibility = "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => visibility,
    });
  });

  afterEach(() => vi.useRealTimers());

  it("says what was done, shows the counts and closes after the countdown when nothing failed", () => {
    const onFinish = vi.fn();
    render(
      <SuccessState
        title="12 contacts imported"
        counts={{ created: 12, updated: 3 }}
        next="Each contact gets a welcome email within the hour."
        onFinish={onFinish}
      />,
    );
    expect(screen.getByRole("heading", { level: 3, name: "12 contacts imported" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Done" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Results" })).toBeTruthy();
    expect(screen.getByText("Created")).toBeTruthy();
    expect(screen.getByText("Updated")).toBeTruthy();
    expect(screen.getByText("Each contact gets a welcome email within the hour.")).toBeTruthy();
    expect(screen.getByText("Closes in 10 s")).toBeTruthy();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByText("Closes in 9 s")).toBeTruthy();
    act(() => vi.advanceTimersByTime(9000));
    expect(onFinish).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(5000));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("never closes itself when something failed, and keeps the failures on screen", () => {
    const onFinish = vi.fn();
    render(
      <SuccessState
        title="10 of 12 contacts imported"
        counts={{ created: 10, failed: 2 }}
        failures={[
          { id: "row-4", label: "Row 4", reason: "The email is already in use." },
          { id: "row-9", label: "Row 9", reason: "The phone number has too few digits." },
        ]}
        onFinish={onFinish}
      />,
    );
    expect(screen.getByRole("img", { name: "Partly done" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "What failed" })).toBeTruthy();
    expect(screen.getByText("The email is already in use.")).toBeTruthy();
    expect(screen.getByText("The phone number has too few digits.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Keep open" })).toBeNull();
    act(() => vi.advanceTimersByTime(30_000));
    expect(onFinish).not.toHaveBeenCalled();
  });

  it("holds the countdown while the tab is hidden", () => {
    visibility = "hidden";
    render(<SuccessState title="Saved" counts={{ updated: 1 }} onFinish={vi.fn()} />);
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByText("Closes in 10 s")).toBeTruthy();
    visibility = "visible";
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByText("Closes in 7 s")).toBeTruthy();
  });

  it("stops for good on Keep open", async () => {
    const onFinish = vi.fn();
    render(<SuccessState title="Saved" onFinish={onFinish} />);
    await act(async () => screen.getByRole("button", { name: "Keep open" }).click());
    expect(screen.queryByText(/Closes in/)).toBeNull();
    act(() => vi.advanceTimersByTime(20_000));
    expect(onFinish).not.toHaveBeenCalled();
  });

  it("stops for good when the person presses or types in the step", () => {
    const pressed = vi.fn();
    const { unmount } = render(
      <SuccessState title="Saved" onFinish={pressed}>
        <button type="button">Send the invitations now</button>
      </SuccessState>,
    );
    fireEvent.pointerDown(screen.getByRole("heading", { name: "Saved" }));
    expect(screen.queryByText(/Closes in/)).toBeNull();
    act(() => vi.advanceTimersByTime(20_000));
    expect(pressed).not.toHaveBeenCalled();
    unmount();
    const typed = vi.fn();
    render(
      <SuccessState title="Saved" onFinish={typed}>
        <button type="button">Send the invitations now</button>
      </SuccessState>,
    );
    fireEvent.keyDown(screen.getByRole("button", { name: "Send the invitations now" }), {
      key: "Tab",
    });
    expect(screen.queryByText(/Closes in/)).toBeNull();
    act(() => vi.advanceTimersByTime(20_000));
    expect(typed).not.toHaveBeenCalled();
  });

  it("is heard once when the countdown starts, never every second", () => {
    const { container } = render(<SuccessState title="Saved" onFinish={vi.fn()} />);
    const spoken = () => container.querySelector("p[aria-live]")?.textContent;
    expect(spoken()).toBe("");
    act(() => vi.advanceTimersByTime(400));
    expect(spoken()).toBe(ANNOUNCED);
    act(() => vi.advanceTimersByTime(3000));
    expect(spoken()).toBe(ANNOUNCED);
    // The seconds on screen are hidden from screen readers.
    expect(screen.getByText("Closes in 7 s").getAttribute("aria-hidden")).toBe("true");
  });

  it("starts no countdown without onFinish or with a length of 0", () => {
    const { unmount } = render(<SuccessState title="Saved" />);
    expect(screen.queryByText(/Closes in/)).toBeNull();
    unmount();
    const onFinish = vi.fn();
    render(<SuccessState title="Saved" onFinish={onFinish} closeAfterSeconds={0} />);
    expect(screen.queryByText(/Closes in/)).toBeNull();
    act(() => vi.advanceTimersByTime(20_000));
    expect(onFinish).not.toHaveBeenCalled();
  });
});
