/**
 * Stackra file contract:
 * Purpose: proves the web PlanView is a region with an ordered list of the steps, says how many are done, marks the
 *          step in progress as the current one, says each step's state in words with the state in `data-state`, and
 *          keeps each title in its own direction right to left.
 * Boundary: jsdom with real React Aria; the locale comes from React Aria's `I18nProvider`.
 * Runtime: browser
 * Governing contract: ADR 0538 (decision 44); ADR 0022 (test placement); WCAG 2.2 SC 1.3.1, 1.4.1.
 */
// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { I18nProvider } from "react-aria-components";

import { PlanView } from "#react/plan-view/plan-view";

/** A plan halfway through. */
const STEPS = [
  { id: "find", title: "Find the late orders", state: "done", detail: "3 found" },
  { id: "draft", title: "Draft the emails", state: "doing" },
  { id: "send", title: "Send them", state: "todo" },
] as const;

describe("PlanView (web)", () => {
  it("lists the steps in order, counts the done ones and marks the current one", () => {
    render(<PlanView title="Chase late orders" steps={STEPS} />);
    const plan = screen.getByRole("region", { name: "Chase late orders" });
    expect(plan.getAttribute("data-slot")).toBe("plan-view");
    expect(within(plan).getByText("1 of 3 done")).toBeTruthy();
    const items = within(plan).getAllByRole("listitem");
    expect(items.map((item) => item.getAttribute("data-state"))).toEqual(["done", "doing", "todo"]);
    expect(items[1]?.getAttribute("aria-current")).toBe("step");
    expect(items[0]?.getAttribute("aria-current")).toBeNull();
    expect(within(items[0] as HTMLElement).getByText("Done")).toBeTruthy();
    expect(within(items[0] as HTMLElement).getByText("3 found")).toBeTruthy();
    expect(within(items[1] as HTMLElement).getByText("In progress")).toBeTruthy();
  });

  it("is named Plan by default", () => {
    render(<PlanView steps={STEPS} />);
    expect(screen.getByRole("region", { name: "Plan" })).toBeTruthy();
  });

  it("keeps each title in its own direction right to left", () => {
    render(
      <I18nProvider locale="ar">
        <PlanView steps={[{ id: "a", title: "ابحث عن الطلبات", state: "doing" }]} />
      </I18nProvider>,
    );
    expect(screen.getByText("ابحث عن الطلبات").getAttribute("dir")).toBe("auto");
  });
});
