/**
 * Stackra file contract:
 * Purpose: proves `AssistantThread` greets with the product's greeting and the page's starters (a starter for another
 *          route is left out) and sends a starter when chosen; draws the person's message and the assistant's answer,
 *          named by the product's name, with its reasoning, its text in its own direction and its source; says so in
 *          an alert when a frame could not be shown; and reads in Arabic, right to left.
 * Boundary: jsdom with real HeroUI, React Aria, `@stackra/i18n`, AI SDK `useChat` and the kit's mock transport; no
 *           network, no model.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (decisions 15, 31 and 32, amendment of 2026-12-05); WCAG 2.2 SC 4.1.3.
 */
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "@stackra/testing";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";

import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { AssistantComposer } from "#react/assistant-composer/assistant-composer";

import { AssistantThread } from "#react/assistant-thread/assistant-thread";

/** The shared fixture's parts this file uses. */
const { renderIn, scripted: scriptedAssistant, withAssistant } = ASSISTANT_FIXTURE;

afterEach(() => {
  cleanup();
});

/** The page the person is on. */
const PAGE = { v: 1, app: "shop", route: "/orders", params: {}, locale: "en" } as const;

describe("AssistantThread", () => {
  it("greets with the product's words and sends a starter of this page when chosen", async () => {
    const { client, heard } = scriptedAssistant();
    await renderIn("en", withAssistant(client, <AssistantThread />, undefined, PAGE));
    await waitFor(() => expect(client.getSnapshot().state).toBe("idle"));
    expect(screen.getByText("Hi, ask me about your orders.")).toBeTruthy();
    expect(screen.queryByText("Change my password")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Which orders are late?" }));
    await waitFor(() =>
      expect(heard[0]).toMatchObject({ type: "send", text: "Which orders are late?" }),
    );
  });

  it("draws the question and the answer with its reasoning, text and source", async () => {
    const { client } = scriptedAssistant();
    await renderIn(
      "en",
      withAssistant(
        client,
        <>
          <AssistantThread />
          <AssistantComposer />
        </>,
      ),
    );
    await waitFor(() => expect(client.getSnapshot().state).toBe("idle"));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Where is order 1042?" } });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));
    const answer = await screen.findByText("Order 1042 ships tomorrow.");
    expect(answer.getAttribute("dir")).toBe("auto");
    expect(screen.getByText("Where is order 1042?")).toBeTruthy();
    const log = screen.getByRole("log");
    expect(within(log).getAllByText("Sage").length).toBeGreaterThan(0);
    expect(within(log).getByText("You")).toBeTruthy();
    expect(screen.getByRole("button", { name: /reasoning|thinking/i })).toBeTruthy();
    expect(await screen.findByRole("button", { name: "1 source" })).toBeTruthy();
  });

  it("says so when a part of the answer could not be shown", async () => {
    const { client } = scriptedAssistant([
      { chunk: { type: "start" } },
      { chunk: { type: "error", errorText: "part_not_shown" } },
    ]);
    await renderIn(
      "en",
      withAssistant(
        client,
        <>
          <AssistantThread />
          <AssistantComposer />
        </>,
      ),
    );
    await waitFor(() => expect(client.getSnapshot().state).toBe("idle"));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Hello" } });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe("Part of this answer couldn't be shown."),
    );
  });

  it("reads in Arabic, right to left", async () => {
    const { client } = scriptedAssistant();
    await renderIn("ar", withAssistant(client, <AssistantThread />, undefined, PAGE));
    const greeting = screen.getByText("مرحبًا، اسألني عن طلباتك.");
    expect(greeting.getAttribute("dir")).toBe("auto");
    expect(greeting.closest("[dir=rtl]")).toBeTruthy();
    expect(screen.getByRole("button", { name: "ما الطلبات المتأخرة؟" })).toBeTruthy();
  });
});
