/**
 * Stackra file contract:
 * Purpose: proves the web Stepper marks the current step `aria-current="step"`, says which steps are complete or
 *          failing, presses only complete steps when linear, and writes "Step 2 of 3" in the compact variant; and that
 *          across the top a label is held inside its own step (full width of the step, wrapping, a long word broken,
 *          two lines at most) while the whole label stays readable to a screen reader (STA-3709).
 * Boundary: jsdom; English words from the catalogue.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-1371; STA-3709.
 */
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";

import { Stepper } from "#react/stepper/stepper";

const STEPS = [
  { id: "basics", label: "Basics" },
  { id: "pricing", label: "Pricing" },
  { id: "review", label: "Review" },
] as const;

describe("Stepper (web)", () => {
  it("marks the current step and presses only complete ones when linear", () => {
    const pressed: string[] = [];
    render(
      <Stepper
        steps={STEPS}
        currentStep="pricing"
        label="Add a product"
        onStepPress={(id) => pressed.push(id)}
      />,
    );
    const list = screen.getByRole("list", { name: "Add a product" });
    expect(list.querySelector("[aria-current=step]")?.textContent).toContain("Pricing");
    const [button, ...others] = screen.getAllByRole("button");
    expect(others).toHaveLength(0);
    expect(button?.textContent).toContain("Basics, Completed");
    if (button) fireEvent.click(button);
    expect(pressed).toEqual(["basics"]);
  });

  it("presses any other step when not linear and says a failing step needs attention", () => {
    render(
      <Stepper
        steps={[...STEPS.slice(0, 2), { id: "review", label: "Review", status: "error" }]}
        currentStep="basics"
        isLinear={false}
        onStepPress={() => undefined}
      />,
    );
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(screen.getByText(/Needs attention/u)).toBeTruthy();
  });

  it("writes the position in the compact variant", () => {
    render(<Stepper steps={STEPS} currentStep="pricing" variant="compact" />);
    expect(screen.getByRole("group", { name: "Progress" }).textContent).toContain("Step 2 of 3");
  });

  // The six steps of Tanel's project flow: at 390 px each gets a column about 60 px wide (STA-3709).
  const SIX = ["Define", "Specify", "Plan", "Build", "Review", "Ship"].map((label) => ({
    id: label.toLowerCase(),
    label,
  }));

  it("holds each label inside its own step across the top, and keeps the whole label readable (STA-3709)", () => {
    render(<Stepper steps={SIX} currentStep="specify" label="Project" />);
    const items = screen.getByRole("list", { name: "Project" }).querySelectorAll("li");
    expect(items).toHaveLength(6);
    for (const [index, item] of [...items].entries()) {
      // The step may shrink below its content, and its box keeps 0.25rem on each side: 0.5rem between labels.
      expect(item.className).toContain("min-w-0");
      expect(item.className).toContain("flex-1");
      expect(item.querySelector("div")?.className).toContain("px-1");
      const name = screen.getByText(SIX[index]?.label ?? "");
      // The text column is the step's width; the label wraps, breaks a long word and clamps at two lines.
      expect(name.parentElement?.className).toContain("w-full");
      expect(name.className).toContain("line-clamp-2");
      expect(name.className).toContain("[overflow-wrap:anywhere]");
      // Clamped visually only: the whole word is still in the accessibility tree.
      expect(name.textContent).toContain(SIX[index]?.label);
    }
  });

  it("does not clamp the labels of a vertical stepper, which has the full width", () => {
    render(<Stepper steps={SIX} currentStep="specify" orientation="vertical" />);
    expect(screen.getByText("Specify").className).not.toContain("line-clamp-2");
  });
});
