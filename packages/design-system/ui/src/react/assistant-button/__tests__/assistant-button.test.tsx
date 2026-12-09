/**
 * Stackra file contract:
 * Purpose: proves the web AssistantButton says "Ask AI" by default, is named by its label when icon-only, reports presses and
 *          is busy while working.
 * Boundary: jsdom with real HeroUI and React Aria; a stand-in slot answers the tasks, so no model runs.
 * Runtime: browser
 * Governing contract: ADR 0507; ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";

import { AssistantButton } from "#react/assistant-button/assistant-button";

describe("AssistantButton (web)", () => {
  it("shows the catalogue's words and reports a press", () => {
    const onPress = vi.fn();
    render(<AssistantButton onPress={onPress} />);
    fireEvent.click(screen.getByRole("button", { name: "Ask AI" }));
    expect(onPress).toHaveBeenCalledOnce();
  });

  it("is named by its label when icon-only, and busy while working", () => {
    render(<AssistantButton isIconOnly label="Improve" status="working" />);
    const button = screen.getByRole("button", { name: "Improve" });
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.textContent).toBe("");
  });
});
