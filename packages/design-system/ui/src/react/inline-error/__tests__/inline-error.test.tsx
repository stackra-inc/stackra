/**
 * Stackra file contract:
 * Purpose: proves the web InlineError: an assertive danger alert in the error list's words for the error's kind, its
 *          one next step as a button handed to `onStep` (none without `onStep`, none for a kind with nothing to do), the
 *          app's own codes read, the caller's own words kept, and the Alert's own props passed through.
 * Boundary: jsdom with real HeroUI.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3746 (one error list).
 */
// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";

import { InlineError } from "#react/inline-error/inline-error";

describe("InlineError (web)", () => {
  it("says what happened and what to do, in the kind's words, as an assertive alert", () => {
    const { container } = render(<InlineError error={new TypeError("Failed to fetch")} />);
    const alert = screen.getByRole("alert");
    expect(alert.getAttribute("aria-live")).toBe("assertive");
    expect(screen.getByText("Cannot reach the server")).toBeTruthy();
    expect(screen.getByText("Check the network connection, then try again.")).toBeTruthy();
    expect(container.querySelector('[data-failure="network"]')).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("draws the next step when the app says what it does, and hands it the step", () => {
    const onStep = vi.fn();
    render(<InlineError error={{ status: 409 }} onStep={onStep} />);
    act(() => screen.getByRole("button", { name: "Reload" }).click());
    expect(onStep).toHaveBeenCalledExactlyOnceWith("reload");
  });

  it("draws no step for a kind with nothing to do", () => {
    render(<InlineError error={{ code: "validation" }} onStep={vi.fn()} />);
    expect(screen.getByText("Check what you entered")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("reads the app's own codes and keeps the caller's own words", () => {
    const { rerender } = render(
      <InlineError
        error={{ code: "plan_limit_reached" }}
        codes={{ plan_limit_reached: "entitlement" }}
      />,
    );
    expect(screen.getByText("Not included in your plan")).toBeTruthy();
    rerender(<InlineError error={{ code: "validation" }} title="The order could not be saved" />);
    expect(screen.getByText("The order could not be saved")).toBeTruthy();
    expect(
      screen.queryByText("Some of the details are not valid. Fix them, then try again."),
    ).toBeNull();
  });

  it("passes the Alert's own props through", () => {
    render(<InlineError error={undefined} className="mine" data-testid="failure" />);
    const element = screen.getByTestId("failure");
    expect(element.className).toContain("mine");
    expect(screen.getByText("Something went wrong on our side")).toBeTruthy();
  });
});
