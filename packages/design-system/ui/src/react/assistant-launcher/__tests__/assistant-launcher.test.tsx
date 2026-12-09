/**
 * Stackra file contract:
 * Purpose: proves the web AssistantLauncher draws nothing without a slot, and with one opens the panel and announces its shortcut,
 *          and Mod+J opens the panel through the shortcut registry.
 * Boundary: jsdom with real HeroUI and React Aria; a stand-in slot answers the tasks, so no model runs.
 * Runtime: browser
 * Governing contract: ADR 0507; ADR 0508; ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { ShortcutProvider } from "@stackra/shortcuts/react";
import { act, fireEvent, render, screen } from "@testing-library/react";

import type { AssistantSlot } from "#contracts/types/assistant-slot.type";
import { AssistantContext } from "#react/hooks/assistant-context";
import { AssistantLauncher } from "#react/assistant-launcher/assistant-launcher";

/** A slot that answers every task with `answer` (or never, with `pending`). */
function slotOf(run: AssistantSlot["run"], overrides: Partial<AssistantSlot> = {}): AssistantSlot {
  return {
    isEnabled: () => true,
    run,
    panel: { isOpen: false, question: undefined, open: vi.fn(), close: vi.fn() },
    ...overrides,
  };
}

describe("AssistantLauncher (web)", () => {
  it("draws nothing without the AI module", () => {
    const { container } = render(<AssistantLauncher />);
    expect(container.textContent).toBe("");
  });

  it("opens the panel and announces the shortcut", () => {
    const slot = slotOf(vi.fn());
    render(
      <AssistantContext.Provider value={slot}>
        <AssistantLauncher />
      </AssistantContext.Provider>,
    );
    const button = screen.getByRole("button", { name: "Ask AI" });
    expect(button.getAttribute("aria-keyshortcuts")).toBe("Meta+J");
    fireEvent.click(button);
    expect(slot.panel.open).toHaveBeenCalledOnce();
  });

  it("opens the panel on Mod+J through the shortcut registry", () => {
    const slot = slotOf(vi.fn());
    render(
      <ShortcutProvider>
        <AssistantContext.Provider value={slot}>
          <AssistantLauncher />
        </AssistantContext.Provider>
      </ShortcutProvider>,
    );
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, code: "KeyJ", key: "j", ctrlKey: true }),
      );
    });
    expect(slot.panel.open).toHaveBeenCalledOnce();
  });
});
