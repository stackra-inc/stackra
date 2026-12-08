/**
 * Stackra file contract:
 * Purpose: proves the native InlineError hands the house Alert the danger tone and the error list's words for the
 *          error's kind, its one next step as a Button handed to `onStep` (none without `onStep`, none for a kind with
 *          nothing to do), and keeps the caller's own words.
 * Boundary: React Native does not render in vitest, so the Alert and the Button are recording stand-ins; what reaches
 *           them is checked.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3746 (one error list).
 */
// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { isValidElement, type ReactElement } from "react";

import { InlineError } from "#native/inline-error/inline-error";

const state = vi.hoisted(() => ({ alert: {} as Record<string, unknown> }));

vi.mock("#native/alert/alert", () => ({
  Alert: (props: Record<string, unknown>) => {
    state.alert = props;
    return null;
  },
}));
vi.mock("#native/button/button", () => ({ Button: () => null }));

/** The props of the step button the Alert was handed, or undefined when it has none. */
const stepButton = (): Record<string, unknown> | undefined => {
  const actions = state.alert["actions"];
  return isValidElement(actions)
    ? ((actions as ReactElement).props as Record<string, unknown>)
    : undefined;
};

describe("InlineError (native)", () => {
  it("hands the Alert the danger tone and the kind's words", () => {
    render(<InlineError error={{ category: "rate_limited" }} />);
    expect(state.alert).toMatchObject({
      tone: "danger",
      title: "Too many tries",
      description: "Wait a moment, then try again.",
    });
    expect(stepButton()).toBeUndefined();
  });

  it("draws the next step when the app says what it does, and hands it the step", () => {
    const onStep = vi.fn();
    render(<InlineError error={{ status: 401 }} onStep={onStep} />);
    expect(stepButton()).toMatchObject({
      children: "Sign in again",
      size: "sm",
      variant: "secondary",
    });
    const press = stepButton()?.["onPress"];
    if (typeof press !== "function") throw new Error("no step button");
    (press as () => void)();
    expect(onStep).toHaveBeenCalledExactlyOnceWith("sign-in");
  });

  it("draws no step for a kind with nothing to do, and keeps the caller's own words", () => {
    render(
      <InlineError error={{ code: "not_found" }} onStep={vi.fn()} title="The order is gone" />,
    );
    expect(stepButton()).toBeUndefined();
    expect(state.alert).toMatchObject({ title: "The order is gone" });
    expect(state.alert["description"]).toBeUndefined();
  });
});
