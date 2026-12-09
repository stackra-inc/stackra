/**
 * Stackra file contract:
 * Purpose: proves the web DatePicker's popover asks the assistant for a day in words and Apply picks it.
 * Boundary: jsdom with real HeroUI and React Aria; a stand-in slot answers the tasks, so no model runs.
 * Runtime: browser
 * Governing contract: ADR 0507; ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { parseDate } from "@internationalized/date";
import { fireEvent, render, screen } from "@testing-library/react";

import type { AssistantSlot } from "#contracts/types/assistant-slot.type";
import { AssistantContext } from "#react/hooks/assistant-context";
import { DatePicker } from "#react/date-picker/date-picker";

/** A slot that answers every task with `answer` (or never, with `pending`). */
function slotOf(run: AssistantSlot["run"], overrides: Partial<AssistantSlot> = {}): AssistantSlot {
  return {
    isEnabled: () => true,
    run,
    panel: { isOpen: false, question: undefined, open: vi.fn(), close: vi.fn() },
    ...overrides,
  };
}

describe("DatePicker with the assistant (web)", () => {
  it("picks the day the assistant proposes", async () => {
    const run = vi.fn(async (..._args: unknown[]) => ({ start: "2026-11-06" }));
    const onChange = vi.fn();
    render(
      <AssistantContext.Provider value={slotOf(run as unknown as AssistantSlot["run"])}>
        <DatePicker label="Due" defaultOpen onChange={onChange} today={parseDate("2026-10-31")} />
      </AssistantContext.Provider>,
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Ask AI" }), {
      target: { value: "next Friday" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ask AI" }));
    expect(run.mock.calls[0]?.[1]).toMatchObject({ today: "2026-10-31", isRange: false });
    fireEvent.click(await screen.findByRole("button", { name: "Apply" }));
    expect(onChange).toHaveBeenCalledWith(parseDate("2026-11-06"));
  });
});
