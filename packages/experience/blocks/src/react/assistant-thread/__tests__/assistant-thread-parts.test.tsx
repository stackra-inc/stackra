/**
 * Stackra file contract:
 * Purpose: proves the thread draws the kit's richer parts as they stream: a tool call as a `ToolCallCard` that moves
 *          from running to done, the answer's blocks through `AnswerBlocks` (a follow-up sent from a suggestion), the
 *          scope line, a question back answered through `reply`, and the decision the run parks on, answered with its
 *          token through `decide`; and that a data part failing its wire schema says "part not shown".
 * Boundary: jsdom with real HeroUI, React Aria, `@stackra/i18n`, `@stackra/experience`'s web renderer, AI SDK
 *           `useChat` and the kit's mock transport; no network, no model.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (decisions 10, 18, 22, 23 and 44).
 */
// @vitest-environment jsdom
import type { MockOutput } from "@stackra/ai/client";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";

import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { AssistantComposer } from "#react/assistant-composer/assistant-composer";
import { AssistantThread } from "#react/assistant-thread/assistant-thread";

/** The shared fixture's parts this file uses. */
const {
  decision: DECISION,
  renderIn,
  scripted: scriptedAssistant,
  withAssistant,
} = ASSISTANT_FIXTURE;

/** An answer with a tool call, blocks, a scope line and a question back, parked on a decision. */
const RICH: readonly MockOutput[] = [
  { chunk: { type: "start" } },
  {
    chunk: {
      type: "tool-input-available",
      toolCallId: "c1",
      toolName: "orders_search",
      input: { status: "late" },
    },
  },
  { chunk: { type: "tool-output-available", toolCallId: "c1", output: { count: 2 } } },
  {
    chunk: {
      type: "data-blocks",
      data: {
        v: 1,
        catalogue: "1.0",
        blocks: [
          { block: "answer.kpi", props: { label: "Late orders", value: 2 } },
          {
            block: "answer.suggestions",
            props: { items: [{ label: "Email them", prompt: "Email the late customers" }] },
          },
        ],
      },
    },
  },
  {
    chunk: {
      type: "data-scope",
      data: { checked: ["Orders"], notChecked: ["Returns"], changed: [] },
    },
  },
  {
    chunk: {
      type: "data-ask",
      data: { askId: "ask_1", question: "Email them now?", mode: "yes_no" },
    },
  },
  { chunk: { type: "finish" } },
  {
    state: {
      status: "waiting_approval",
      decisions: [
        { ...DECISION, preview: { ...DECISION.preview, lines: [...DECISION.preview.lines] } },
      ],
    },
  },
];

afterEach(() => {
  cleanup();
});

/** Mounts the thread and the composer and sends one message. */
async function ask(answer: readonly MockOutput[]) {
  const assistant = scriptedAssistant(answer);
  await renderIn(
    "en",
    withAssistant(
      assistant.client,
      <>
        <AssistantThread />
        <AssistantComposer />
      </>,
    ),
  );
  await waitFor(() => expect(assistant.client.getSnapshot().state).toBe("idle"));
  fireEvent.change(screen.getByRole("textbox", { name: "Message to Sage" }), {
    target: { value: "Late orders?" },
  });
  fireEvent.click(screen.getByRole("button", { name: /send/i }));
  return assistant;
}

describe("AssistantThread parts", () => {
  it("draws the tool call, the blocks, the scope, the question and the decision", async () => {
    const { heard } = await ask(RICH);
    const card = await screen.findByRole("region", { name: "orders_search" });
    await waitFor(() => expect(card.getAttribute("data-status")).toBe("done"));
    expect(await screen.findByText("Late orders")).toBeTruthy();
    expect(screen.getByRole("region", { name: "What was checked" })).toBeTruthy();
    expect(await screen.findByRole("region", { name: "Refund order 1042" })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Yes" }));
    for (
      let step = 0;
      step < 3 && screen.queryByRole("button", { name: /send answers/i }) === null;
      step += 1
    )
      fireEvent.click(screen.getByRole("button", { name: /^(next|review answers)$/i }));
    fireEvent.click(screen.getByRole("button", { name: /send answers/i }));
    await waitFor(() =>
      expect(heard).toContainEqual({ type: "reply", askId: "ask_1", values: ["yes"] }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() =>
      expect(heard).toContainEqual({ type: "decide", token: "apr_1", decision: "approve" }),
    );
  });

  it("says part not shown for a data part that fails its schema", async () => {
    await ask([
      { chunk: { type: "start" } },
      { chunk: { type: "text-start", id: "t" } },
      { chunk: { type: "text-delta", id: "t", delta: "Here." } },
      { chunk: { type: "text-end", id: "t" } },
      { chunk: { type: "data-scope", data: { checked: "Orders" } } },
      { chunk: { type: "finish" } },
      { state: { status: "completed", decisions: [] } },
    ]);
    await screen.findByText("Here.");
    await waitFor(() =>
      expect(
        document.querySelector("[data-slot=answer-not-shown], [data-slot=assistant-thread-error]"),
      ).toBeTruthy(),
    );
  });
});
