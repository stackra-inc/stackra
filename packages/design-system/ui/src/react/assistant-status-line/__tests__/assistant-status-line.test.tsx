/**
 * Stackra file contract:
 * Purpose: proves the web AssistantStatusLine shows Stop while working, the message and Try again on error, and nothing idle.
 * Boundary: jsdom with real HeroUI and React Aria; a stand-in slot answers the tasks, so no model runs.
 * Runtime: browser
 * Governing contract: ADR 0507; ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";

import { AssistantStatusLine } from "#react/assistant-status-line/assistant-status-line";

describe("AssistantStatusLine (web)", () => {
  it("offers Stop while working and Try again on error", () => {
    const onStop = vi.fn();
    const onRetry = vi.fn();
    const { rerender } = render(
      <AssistantStatusLine status="working" onStop={onStop} onRetry={onRetry} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(onStop).toHaveBeenCalledOnce();
    rerender(<AssistantStatusLine status="error" onStop={onStop} onRetry={onRetry} />);
    expect(screen.getByText("That didn't work. Try again.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
    rerender(<AssistantStatusLine status="idle" />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
