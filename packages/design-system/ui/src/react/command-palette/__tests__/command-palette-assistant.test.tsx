/**
 * Stackra file contract:
 * Purpose: proves the web CommandPalette offers "Ask AI" with the typed words when a slot is on, and opens the panel with
 *          them.
 * Boundary: jsdom with real HeroUI and React Aria; a stand-in slot answers the tasks, so no model runs.
 * Runtime: browser
 * Governing contract: ADR 0507; ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";

import type { AssistantSlot } from "#contracts/types/assistant-slot.type";
import { AssistantContext } from "#react/hooks/assistant-context";
import { CommandPalette } from "#react/command-palette/command-palette";

/** A slot that answers every task with `answer` (or never, with `pending`). */
function slotOf(run: AssistantSlot["run"], overrides: Partial<AssistantSlot> = {}): AssistantSlot {
  return {
    isEnabled: () => true,
    run,
    panel: { isOpen: false, question: undefined, open: vi.fn(), close: vi.fn() },
    ...overrides,
  };
}

describe("CommandPalette with the assistant (web)", () => {
  it("hands the typed question to the Ask AI panel", () => {
    const slot = slotOf(vi.fn());
    const onAction = vi.fn();
    render(
      <AssistantContext.Provider value={slot}>
        <CommandPalette sections={[]} onAction={onAction} defaultOpen />
      </AssistantContext.Provider>,
    );
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "late orders" } });
    fireEvent.click(screen.getByRole("option", { name: "Ask AI: late orders" }));
    expect(slot.panel.open).toHaveBeenCalledWith("late orders");
    expect(onAction).not.toHaveBeenCalled();
  });
});
