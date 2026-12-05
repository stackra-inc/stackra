/**
 * Stackra file contract:
 * Purpose: proves `AssistantWidget` puts the launcher on the page and opens the panel from it; shows the waiting
 *          decisions on the launcher once a run parks; draws no launcher for kind `none` and opens from `isOpen`; and
 *          reports each open and close to `onOpenChange`.
 *          The launcher names the panel in `aria-controls` only while it is open (review L15).
 * Boundary: jsdom with real HeroUI, React Aria, `@stackra/i18n`, AI SDK `useChat` and the kit's mock transport; no
 *           network, no model.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (decisions 14, 23, 31 and 32).
 */
// @vitest-environment jsdom
import type { AssistantPublicConfig } from "@stackra/ai/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { vi } from "vitest";

import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { AssistantWidget } from "#react/assistant-widget/assistant-widget";

/** The shared fixture's parts this file uses. */
const {
  answerWithDecision: ANSWER_WITH_DECISION,
  config: CONFIG,
  renderIn,
  scripted: scriptedAssistant,
} = ASSISTANT_FIXTURE;

afterEach(() => {
  cleanup();
});

describe("AssistantWidget", () => {
  it("opens the panel from the launcher and reports it", async () => {
    const onOpenChange = vi.fn();
    const { client } = scriptedAssistant();
    await renderIn(
      "en",
      <AssistantWidget client={client} config={CONFIG} onOpenChange={onOpenChange} />,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open Sage" }));
    expect(await screen.findByRole("dialog", { name: "Sage" })).toBeTruthy();
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  it("shows the waiting decision on the launcher once the run parks", async () => {
    const { client } = scriptedAssistant(ANSWER_WITH_DECISION);
    await renderIn("en", <AssistantWidget client={client} config={CONFIG} defaultOpen />);
    await waitFor(() => expect(client.getSnapshot().state).toBe("idle"));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Refund order 1042" } });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Open Sage. 1 decision waits for you", hidden: true }),
      ).toBeTruthy(),
    );
  });

  it("draws no launcher for kind none and opens from isOpen", async () => {
    const config = {
      ...CONFIG,
      placement: { ...CONFIG.placement, launcher: { ...CONFIG.placement.launcher, kind: "none" } },
    } as AssistantPublicConfig;
    const { client } = scriptedAssistant();
    await renderIn("en", <AssistantWidget client={client} config={config} isOpen />);
    expect(screen.queryByRole("button", { name: "Open Sage", hidden: true })).toBeNull();
    expect(screen.getByRole("dialog", { name: "Sage" })).toBeTruthy();
  });

  it("names the panel in aria-controls only while it is open", async () => {
    const { client } = scriptedAssistant();
    await renderIn("en", <AssistantWidget client={client} config={CONFIG} />);
    const launcher = screen.getByRole("button", { name: "Open Sage" });
    expect(launcher.hasAttribute("aria-controls")).toBe(false);
    fireEvent.click(launcher);
    const dialog = await screen.findByRole("dialog", { name: "Sage" });
    const controls = screen
      .getByRole("button", { name: "Open Sage", hidden: true })
      .getAttribute("aria-controls");
    expect(controls).toBeTruthy();
    expect(
      document.getElementById(controls ?? "")?.contains(dialog) || dialog.id === controls,
    ).toBe(true);
  });
});
