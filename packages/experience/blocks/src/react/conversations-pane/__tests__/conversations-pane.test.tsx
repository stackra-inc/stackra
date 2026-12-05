/**
 * Stackra file contract:
 * Purpose: proves `ConversationsPane` is a navigation region named "Conversations" with "New conversation" and the
 *          past conversations, opens the one chosen and starts a new one through the host, and reads in Arabic, right
 *          to left.
 * Boundary: jsdom with real HeroUI, React Aria and `@stackra/i18n`; the host's callbacks are spies.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (decisions 15 and 32); WCAG 2.2 SC 1.3.1, 2.4.1.
 */
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "@stackra/testing";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { vi } from "vitest";

import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { ConversationsPane } from "#react/conversations-pane/conversations-pane";

/** The shared fixture's parts this file uses. */
const { renderIn } = ASSISTANT_FIXTURE;

/** Two past conversations. */
const PAST = [
  { id: "thr_1", title: "Late orders", updatedAt: "2026-12-05T08:00:00Z" },
  { id: "thr_2", title: "Refund for 1042", updatedAt: "2026-12-04T08:00:00Z" },
];

afterEach(() => {
  cleanup();
});

describe("ConversationsPane", () => {
  it("opens a past conversation and starts a new one", async () => {
    const onSelect = vi.fn();
    const onNew = vi.fn();
    await renderIn(
      "en",
      <ConversationsPane
        conversations={PAST}
        selectedId="thr_1"
        onSelect={onSelect}
        onNew={onNew}
      />,
    );
    const pane = screen.getByRole("navigation", { name: "Conversations" });
    fireEvent.click(within(pane).getByRole("button", { name: "New conversation" }));
    expect(onNew).toHaveBeenCalledOnce();
    fireEvent.click(within(pane).getByText("Refund for 1042"));
    expect(onSelect).toHaveBeenCalledWith("thr_2");
  });

  it("reads in Arabic, right to left", async () => {
    await renderIn(
      "ar",
      <ConversationsPane conversations={PAST} onSelect={vi.fn()} onNew={vi.fn()} />,
    );
    const pane = screen.getByRole("navigation", { name: "المحادثات" });
    expect(within(pane).getByRole("button", { name: "محادثة جديدة" })).toBeTruthy();
    expect(pane.closest("[dir=rtl]")).toBeTruthy();
  });
});
