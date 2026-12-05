/**
 * Stackra file contract:
 * Purpose: proves the waiting decisions follow the client's press rule: a pressed card waits; a `write_failed` naming
 *          its token frees it, and a second one frees it again; a refusal naming nothing (or another token) leaves it
 *          waiting; and a decision that waits while the thread has no message is still drawn (a run started elsewhere,
 *          or a reload with no turns).
 *          A pressed card stays pending when the list remounts (review L-R2).
 * Boundary: jsdom with real HeroUI, React Aria, `@stackra/i18n`, AI SDK `useChat` and the kit's mock transport, whose
 *           server answers `decide` with the scripted refusal; no network, no model.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (decisions 23 and 24, amendment of 2026-12-05).
 */
// @vitest-environment jsdom
import { createAssistantClient, createMockTransport } from "@stackra/ai/client";
import type { MockOutput } from "@stackra/ai/client";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";

import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { AssistantThread } from "#react/assistant-thread/assistant-thread";

/** The shared fixture's parts this file uses. */
const { decision: DECISION, renderIn, withAssistant } = ASSISTANT_FIXTURE;

/** The run state that parks on the fixture's decision. */
const PARKED: MockOutput = {
  state: {
    status: "waiting_approval",
    decisions: [
      { ...DECISION, preview: { ...DECISION.preview, lines: [...DECISION.preview.lines] } },
    ],
  },
};

afterEach(() => {
  cleanup();
});

/** A client whose server parks on a decision when it hears a reply, and answers each decide with `onDecide`. */
function parked(onDecide: readonly MockOutput[]) {
  const heard: unknown[] = [];
  const transport = createMockTransport({
    respond: (message) => {
      heard.push(message);
      if (message.type === "reply") return [PARKED];
      return message.type === "decide" ? onDecide : [];
    },
  });
  const client = createAssistantClient({ transport });
  client.open("thr_1");
  return { client, transport, heard };
}

/** Whether the card's Approve is disabled. */
const isLocked = () => {
  const approve = screen.getByRole("button", { name: "Approve" });
  return approve.hasAttribute("disabled") || approve.getAttribute("aria-disabled") === "true";
};

/** Mounts the thread and brings the decision in with no message in the thread. */
async function mount(onDecide: readonly MockOutput[]) {
  const assistant = parked(onDecide);
  await renderIn("en", withAssistant(assistant.client, <AssistantThread />));
  await waitFor(() => expect(assistant.client.getSnapshot().state).toBe("idle"));
  act(() => void assistant.client.reply({ askId: "ask_0", skip: true }));
  await screen.findByRole("region", { name: "Refund order 1042" });
  return assistant;
}

describe("AssistantDecisions", () => {
  it("draws a waiting decision while the thread has no message", async () => {
    await mount([]);
    expect(document.querySelector("[data-slot=assistant-thread]")?.hasAttribute("data-empty")).toBe(
      true,
    );
    expect(screen.getByRole("button", { name: "Approve" })).toBeTruthy();
  });

  it("frees a card each time a write_failed names its token", async () => {
    const { heard } = await mount([{ refused: "write_failed", ref: DECISION.token }]);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() =>
      expect(heard.filter((m) => (m as { type: string }).type === "decide")).toHaveLength(1),
    );
    await waitFor(() => expect(isLocked()).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() =>
      expect(heard.filter((m) => (m as { type: string }).type === "decide")).toHaveLength(2),
    );
    await waitFor(() => expect(isLocked()).toBe(false));
  });

  it("leaves a pressed card waiting when a refusal names something else", async () => {
    const { transport } = await mount([{ refused: "rate_limited", ref: "apr_other" }]);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(isLocked()).toBe(true));
    act(() => transport.refuse("rate_limited"));
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
    expect(isLocked()).toBe(true);
  });

  it("keeps a pressed card pending when the list remounts", async () => {
    const assistant = await mount([]);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(isLocked()).toBe(true));
    cleanup();
    await renderIn("en", withAssistant(assistant.client, <AssistantThread />));
    await screen.findByRole("region", { name: "Refund order 1042" });
    expect(isLocked()).toBe(true);
  });
});
