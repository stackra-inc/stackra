/**
 * Stackra file contract:
 * Purpose: proves the web `toast.failure`: one toast in the danger tone, announced as an alert, with the error list's
 *          words for the error's kind; its next step as the action, handed to `onStep` and closing the toast; no
 *          action without `onStep` or for a kind with nothing to do; and the app's own codes read.
 * Boundary: jsdom with real HeroUI and React Aria, with stand-ins for `matchMedia` and `ResizeObserver`.
 * Runtime: browser
 * Governing contract: ADR 0312; ADR 0022 (test placement); STA-3746 (one error list).
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import { toast } from "#react/toast/toast";
import { ToastProvider } from "#react/toast/toast-provider";

/** Watches nothing: jsdom has no layout. */
class ResizeObserverStandIn {
  observe() {}

  unobserve() {}

  disconnect() {}
}

describe("toast.failure (web)", () => {
  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", ResizeObserverStandIn);
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
  });

  afterEach(() => {
    act(() => toast.clear());
    vi.unstubAllGlobals();
  });

  it("shows the kind's words in the danger tone, as an alert", async () => {
    render(<ToastProvider dismissLabel="Dismiss" />);
    act(() => {
      toast.failure(new TypeError("Failed to fetch"));
    });
    const title = await screen.findByText("Cannot reach the server");
    expect(title.closest('[role="alert"]')).toBeTruthy();
    expect(screen.getByText("Check the network connection, then try again.")).toBeTruthy();
    expect(document.querySelector('[data-slot="toast"]')?.className).toContain("toast--danger");
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("offers the next step, hands it to onStep and closes", async () => {
    render(<ToastProvider dismissLabel="Dismiss" />);
    const onStep = vi.fn();
    act(() => {
      toast.failure({ code: "conflict" }, { onStep });
    });
    const reload = await screen.findByRole("button", { name: "Reload" });
    act(() => {
      fireEvent.click(reload);
    });
    expect(onStep).toHaveBeenCalledExactlyOnceWith("reload");
    await vi.waitFor(() =>
      expect(screen.queryByText("This changed while you were working")).toBeNull(),
    );
  });

  it("offers no step for a kind with nothing to do, and reads the app's own codes", async () => {
    render(<ToastProvider dismissLabel="Dismiss" />);
    act(() => {
      toast.failure(
        { code: "seat_taken" },
        { codes: { seat_taken: "validation" }, onStep: vi.fn() },
      );
    });
    expect(await screen.findByText("Check what you entered")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /Try again|Reload|Sign in again|Open settings/ }),
    ).toBeNull();
  });
});
