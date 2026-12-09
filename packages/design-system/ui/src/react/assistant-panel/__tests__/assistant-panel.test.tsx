/**
 * Stackra file contract:
 * Purpose: proves the web AssistantPanel names the screen, asks a handed-over question once, and marks the answer as the assistant's.
 * Boundary: jsdom with real HeroUI and React Aria; a stand-in slot answers the tasks, so no model runs.
 * Runtime: browser
 * Governing contract: ADR 0507; ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";

import type { AssistantSlot } from "#contracts/types/assistant-slot.type";
import { AssistantContext } from "#react/hooks/assistant-context";
import { AssistantPanel } from "#react/assistant-panel/assistant-panel";

/** A slot that answers every task with `answer` (or never, with `pending`). */
function slotOf(run: AssistantSlot["run"], overrides: Partial<AssistantSlot> = {}): AssistantSlot {
  return {
    isEnabled: () => true,
    run,
    panel: { isOpen: false, question: undefined, open: vi.fn(), close: vi.fn() },
    ...overrides,
  };
}

describe("AssistantPanel (web)", () => {
  it("asks the question it was opened with and shows the answer marked", async () => {
    const run = vi.fn(async (..._args: unknown[]) => "Three orders wait for you.");
    render(
      <AssistantContext.Provider
        value={slotOf(run as unknown as AssistantSlot["run"], {
          screenLabel: "Orders",
          panel: { isOpen: true, question: "What waits?", open: vi.fn(), close: vi.fn() },
        })}
      >
        <AssistantPanel />
      </AssistantContext.Provider>,
    );
    expect(screen.getByText("On this screen: Orders")).toBeTruthy();
    await screen.findByText("Three orders wait for you.");
    expect(run).toHaveBeenCalledOnce();
    expect(run.mock.calls[0]?.[0]).toBe("ask");
    expect(screen.getByText("Made with AI")).toBeTruthy();
  });
});
