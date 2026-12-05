/**
 * Stackra file contract:
 * Purpose: proves the web Reasoning is a disclosure named by its summary that opens to a named list of steps, and
 *          shimmers "Thinking…" while it streams.
 *          Plain-text steps (`text`, a data prop) and the trace's data hooks (STA-3317).
 * Boundary: jsdom with the real HeroUI Disclosure.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-1371.
 */
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";

import { Reasoning } from "#react/reasoning/reasoning";

const STEPS = [
  { key: "search", label: "Searched the menu", content: "Found 12 dishes." },
  { key: "pick", content: "Picked the three cheapest." },
];

describe("Reasoning (web)", () => {
  it("opens to the named list of steps", () => {
    render(<Reasoning steps={STEPS} summary="Thought for 4s" />);
    const trigger = screen.getByRole("button", { name: "Thought for 4s" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const list = screen.getByRole("list", { name: "Reasoning steps" });
    expect(list.querySelectorAll("li")).toHaveLength(2);
    expect(screen.getByText("Searched the menu")).toBeTruthy();
  });

  it("shimmers while streaming", () => {
    render(<Reasoning steps={STEPS} isStreaming />);
    expect(screen.getByRole("status").textContent).toBe("Thinking…");
  });

  it("draws a step given as plain text, and marks the trace and its streaming", () => {
    const { container } = render(
      <Reasoning
        isStreaming
        defaultExpanded
        steps={[{ key: "a", label: "Read", text: "Read the orders" }]}
      />,
    );
    expect(screen.getByText("Read the orders").getAttribute("dir")).toBe("auto");
    const trace = container.querySelector("[data-slot=reasoning]");
    expect(trace?.hasAttribute("data-streaming")).toBe(true);
  });
});
