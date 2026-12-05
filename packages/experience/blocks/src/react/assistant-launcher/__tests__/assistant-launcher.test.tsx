/**
 * Stackra file contract:
 * Purpose: proves `AssistantLauncher` is a button named "Open <name>" that says whether its panel is open and which
 *          panel it controls, opens on a press and on the keyboard, folds the waiting decisions into its name while the
 *          badge shows the count, draws the mark alone as a `fab`, floats at the logical inline end, and reads in
 *          Arabic.
 * Boundary: jsdom with real HeroUI, React Aria and `@stackra/i18n`; no provider needed beyond the configuration.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (decisions 31 and 32); WCAG 2.2 SC 2.1.1, 4.1.2.
 */
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "@stackra/testing";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";

import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { AssistantLauncher } from "#react/assistant-launcher/assistant-launcher";

/** The shared fixture's parts this file uses. */
const { renderIn, scripted: scriptedAssistant, withAssistant } = ASSISTANT_FIXTURE;

afterEach(() => {
  cleanup();
});

describe("AssistantLauncher", () => {
  it("opens on a press and on the keyboard, and says what it controls", async () => {
    const onPress = vi.fn();
    const { client } = scriptedAssistant();
    await renderIn(
      "en",
      withAssistant(
        client,
        <AssistantLauncher isOpen={false} onPress={onPress} controls="panel" />,
      ),
    );
    const button = screen.getByRole("button", { name: "Open Sage" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.getAttribute("aria-controls")).toBe("panel");
    expect(button.getAttribute("aria-haspopup")).toBe("dialog");
    expect(button.className).toContain("end-4");
    fireEvent.click(button);
    fireEvent.keyDown(button, { key: "Enter" });
    fireEvent.keyUp(button, { key: "Enter" });
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it("folds the waiting decisions into its name and shows the count", async () => {
    const { client } = scriptedAssistant();
    await renderIn(
      "en",
      withAssistant(client, <AssistantLauncher isOpen onPress={vi.fn()} pending={2} kind="fab" />),
    );
    const button = screen.getByRole("button", { name: "Open Sage. 2 decisions wait for you" });
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(button.dataset["decisions"]).toBe("2");
    expect(button.querySelector("[data-slot=assistant-launcher-pending]")?.textContent).toBe("2");
    expect(screen.queryByText("Sage")).toBeNull();
  });

  it("reads in Arabic", async () => {
    const { client } = scriptedAssistant();
    await renderIn(
      "ar",
      withAssistant(client, <AssistantLauncher isOpen={false} onPress={vi.fn()} />),
    );
    expect(screen.getByRole("button", { name: "افتح حكيم" })).toBeTruthy();
  });
});
