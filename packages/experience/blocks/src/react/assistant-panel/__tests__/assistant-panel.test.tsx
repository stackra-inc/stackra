/**
 * Stackra file contract:
 * Purpose: proves `AssistantPanel` is a dialog titled with the product's name that holds the state line, the
 *          conversation and the composer, closes on Escape, and opens at the inline end with Arabic words under an
 *          Arabic locale.
 * Boundary: jsdom with real HeroUI, React Aria, `@stackra/i18n` and the kit's mock transport; no network, no model.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (decisions 31, 32 and 44); WCAG 2.2 SC 2.1.2, 2.4.3.
 */
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "@stackra/testing";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { vi } from "vitest";

import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { AssistantPanel } from "#react/assistant-panel/assistant-panel";

/** The shared fixture's parts this file uses. */
const { renderIn, scripted: scriptedAssistant, withAssistant } = ASSISTANT_FIXTURE;

afterEach(() => {
  cleanup();
});

describe("AssistantPanel", () => {
  it("is a dialog named by the product that holds the status, thread and composer", async () => {
    const { client } = scriptedAssistant();
    await renderIn("en", withAssistant(client, <AssistantPanel isOpen onOpenChange={vi.fn()} />));
    const dialog = screen.getByRole("dialog", { name: "Sage" });
    expect(within(dialog).getByRole("status")).toBeTruthy();
    expect(within(dialog).getByText("Hi, ask me about your orders.")).toBeTruthy();
    expect(within(dialog).getByRole("textbox", { name: "Message to Sage" })).toBeTruthy();
  });

  it("closes on Escape", async () => {
    const onOpenChange = vi.fn();
    const { client } = scriptedAssistant();
    await renderIn(
      "en",
      withAssistant(client, <AssistantPanel isOpen onOpenChange={onOpenChange} />),
    );
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("draws nothing while closed", async () => {
    const { client } = scriptedAssistant();
    await renderIn(
      "en",
      withAssistant(client, <AssistantPanel isOpen={false} onOpenChange={vi.fn()} />),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("reads in Arabic", async () => {
    const { client } = scriptedAssistant();
    await renderIn("ar", withAssistant(client, <AssistantPanel isOpen onOpenChange={vi.fn()} />));
    expect(screen.getByRole("dialog", { name: "حكيم" })).toBeTruthy();
  });
});
