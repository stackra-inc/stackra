/**
 * Stackra file contract:
 * Purpose: proves `AssistantStatus` is a polite live region that is always in the page and empty while idle, says how
 *          many decisions wait once a run parks on one, puts a refusal in plain words (and keeps its code in
 *          `data-refusal`), and reads in Arabic, right to left, under an Arabic locale.
 * Boundary: jsdom with real HeroUI, React Aria, `@stackra/i18n` and the kit's mock transport; no network, no model.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (decisions 12, 15 and 32); WCAG 2.2 SC 4.1.3.
 */
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "@stackra/testing";
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";

import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { AssistantComposer } from "#react/assistant-composer/assistant-composer";

import { AssistantStatus } from "#react/assistant-status/assistant-status";

/** The shared fixture's parts this file uses. */
const {
  answerWithDecision: ANSWER_WITH_DECISION,
  renderIn,
  scripted: scriptedAssistant,
  withAssistant,
} = ASSISTANT_FIXTURE;

afterEach(() => {
  cleanup();
});

/** Sends `text` through the composer. */
function sendThrough(text: string) {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: /send/i }));
}

describe("AssistantStatus", () => {
  it("is an empty polite live region while idle", async () => {
    const { client } = scriptedAssistant();
    await renderIn("en", withAssistant(client, <AssistantStatus />));
    const status = screen.getByRole("status");
    await waitFor(() => expect(status.getAttribute("data-state")).toBe("idle"));
    expect(status.textContent).toBe("");
    expect(status.getAttribute("aria-atomic")).toBe("true");
    expect(status.getAttribute("data-slot")).toBe("assistant-status");
  });

  it("says how many decisions wait once the run parks on one", async () => {
    const { client } = scriptedAssistant(ANSWER_WITH_DECISION);
    await renderIn(
      "en",
      withAssistant(
        client,
        <>
          <AssistantStatus />
          <AssistantComposer />
        </>,
      ),
    );
    await waitFor(() => expect(screen.getByRole("status").dataset["state"]).toBe("idle"));
    sendThrough("Refund order 1042");
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toBe("1 decision waits for you"),
    );
    expect(screen.getByRole("status").dataset["state"]).toBe("waiting_decision");
  });

  it("puts a refusal in words and keeps its code", async () => {
    const { client, transport } = scriptedAssistant();
    await renderIn("en", withAssistant(client, <AssistantStatus />));
    await waitFor(() => expect(screen.getByRole("status").dataset["state"]).toBe("idle"));
    act(() => transport.refuse("rate_limited"));
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toBe(
        "Too many messages at once. Wait a moment.",
      ),
    );
    expect(screen.getByRole("status").dataset["refusal"]).toBe("rate_limited");
  });

  it("reads in Arabic, right to left", async () => {
    const { client, transport } = scriptedAssistant();
    await renderIn("ar", withAssistant(client, <AssistantStatus />));
    await waitFor(() => expect(screen.getByRole("status").dataset["state"]).toBe("idle"));
    act(() => transport.refuse("disabled"));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("المساعد متوقف هنا."));
    expect(screen.getByRole("status").closest("[dir]")?.getAttribute("dir")).toBe("rtl");
  });
});
