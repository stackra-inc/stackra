/**
 * Stackra file contract:
 * Purpose: the assistant's accessibility pass (STA-3317): axe finds no violation in the open widget after an answer
 *          with a waiting decision, in English and in Arabic, nor in every catalogue v1 answer block; the keyboard
 *          opens the panel from the launcher, focus moves into the panel, and Escape closes it and gives focus back to
 *          the launcher; a streamed answer is not read word by word (the log does not announce) and a polite status
 *          says "Sage answered." once when the answer ends, cleared when the next one is asked for.
 *          No announcement after a history rebuild (review L14).
 * Boundary: jsdom with real HeroUI, React Aria, `@stackra/i18n`, `@stackra/experience`'s web renderer, AI SDK
 *           `useChat`, the kit's mock transport and axe-core. jsdom has no layout or colour, so axe's colour-contrast
 *           rule is off here; the playground's Playwright tier checks contrast on real pages (ADR 0302).
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (decisions 32 and 44); WCAG 2.2 SC 2.1.1, 2.1.2, 2.4.3, 4.1.2, 4.1.3.
 */
// @vitest-environment jsdom
import type { AnswerNode } from "@stackra/ai/contracts";
import { afterEach, beforeAll, describe, expect, it } from "@stackra/testing";
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";

import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { AnswerBlocks } from "#react/answer-blocks/answer-blocks";
import { AssistantWidget } from "#react/assistant-widget/assistant-widget";

/** The shared fixture's parts this file uses. */
const {
  answerWithDecision: ANSWER_WITH_DECISION,
  config: CONFIG,
  renderIn,
  scripted: scriptedAssistant,
} = ASSISTANT_FIXTURE;

/** One node of each catalogue v1 block, for the axe pass over the blocks. */
const BLOCKS: readonly AnswerNode[] = [
  { block: "answer.kpi", props: { label: "Late orders", value: 3 } },
  { block: "answer.kpi_group", props: { items: [{ label: "Open", value: 12 }] } },
  {
    block: "answer.chart",
    props: { kind: "line", x: "Week", series: [{ label: "Orders", points: [4, 6] }] },
  },
  {
    block: "answer.table",
    props: { columns: [{ key: "order", label: "Order", kind: "text" }], rows: [["1042"]] },
  },
  { block: "answer.record_list", props: { items: [{ handle: "r1", title: "Order 1042" }] } },
  { block: "answer.properties", props: { items: [{ label: "Customer", value: "Mona" }] } },
  { block: "answer.timeline", props: { items: [{ at: "2026-12-04T10:00:00Z", title: "Packed" }] } },
  { block: "answer.steps", props: { items: [{ title: "Find the orders", state: "doing" }] } },
  { block: "answer.alert", props: { tone: "info", title: "All shipped" } },
  {
    block: "answer.form",
    props: {
      id: "f1",
      actionKey: "orders.order.refund@1",
      values: { amount: "40" },
      submitLabel: "Refund",
    },
  },
  {
    block: "answer.actions",
    props: { items: [{ label: "Ask again", action: "prompt", target: "Again" }] },
  },
  {
    block: "answer.suggestions",
    props: { items: [{ label: "Ship today?", prompt: "Which ship today?" }] },
  },
  { block: "answer.draft", props: { channel: "note", body: "Call the courier." } },
  { block: "answer.code", props: { language: "ts", code: "const late = 3;" } },
  { block: "answer.diff", props: { files: [{ path: "notes.md", before: "a", after: "b" }] } },
  {
    block: "answer.artifact",
    props: { artifactId: "a1", name: "late.csv", kind: "csv", version: 1, bytes: 10 },
  },
  { block: "answer.widget_ref", props: { widgetKey: "orders.late" } },
  {
    block: "answer.guide",
    props: { anchor: "orders.filters", title: "Filter late orders", steps: ["Open Filters"] },
  },
  { block: "answer.no_source", props: { reason: "no_tool_result" } },
];

/** The rules jsdom cannot judge: it has no colours. */
const OPTIONS: axe.RunOptions = { rules: { "color-contrast": { enabled: false } } };

/** The ids of axe's violations in the whole document (the panel is a portal). */
async function violations(): Promise<readonly string[]> {
  const result = await axe.run(document.body, OPTIONS);
  return result.violations.map(
    (violation) => `${violation.id}: ${violation.nodes[0]?.target.join(" ")}`,
  );
}

beforeAll(() => {
  // jsdom has no layout: the charts measure their box through ResizeObserver.
  globalThis.ResizeObserver ??= class {
    observe() {}

    unobserve() {}

    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

/** The thread's announcer region. */
const announcer = () => document.querySelector("[data-slot=assistant-announcer]");

afterEach(() => {
  cleanup();
});

/** Opens the widget, asks a question and waits for the answer and its decision. */
async function answered(locale: "en" | "ar") {
  const assistant = scriptedAssistant(ANSWER_WITH_DECISION);
  await renderIn(locale, <AssistantWidget client={assistant.client} config={CONFIG} defaultOpen />);
  await waitFor(() => expect(assistant.client.getSnapshot().state).toBe("idle"));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Refund order 1042" } });
  fireEvent.click(screen.getByRole("button", { name: /send|إرسال/i }));
  await waitFor(() => expect(assistant.client.getSnapshot().state).toBe("waiting_decision"));
  await screen.findByRole("region", { name: "Refund order 1042" });
  return assistant;
}

describe("assistant accessibility", () => {
  it.each(["en", "ar"] as const)(
    "has no axe violation in the open widget after an answer (%s)",
    async (locale) => {
      await answered(locale);
      expect(await violations()).toEqual([]);
    },
  );

  it("has no axe violation in any catalogue block", async () => {
    // An answer always sits in a landmark (the panel's dialog, or the page's main): axe's region rule needs one.
    await renderIn(
      "en",
      <main>
        <AnswerBlocks part={{ v: 1, catalogue: "1.0", blocks: [...BLOCKS] }} />
      </main>,
    );
    expect(await violations()).toEqual([]);
  });

  it("opens from the keyboard, takes focus in, and gives it back on Escape", async () => {
    const { client } = scriptedAssistant();
    await renderIn("en", <AssistantWidget client={client} config={CONFIG} />);
    const launcher = screen.getByRole("button", { name: "Open Sage" });
    act(() => launcher.focus());
    fireEvent.keyDown(launcher, { key: "Enter" });
    fireEvent.keyUp(launcher, { key: "Enter" });
    const dialog = await screen.findByRole("dialog", { name: "Sage" });
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    fireEvent.keyDown(document.activeElement as Element, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Open Sage" })),
    );
  });

  it("reads each finished answer once, never word by word", async () => {
    await answered("en");
    expect(screen.getByRole("log").getAttribute("aria-live")).toBe("off");
    expect(announcer()?.getAttribute("role")).toBe("status");
    await waitFor(() => expect(announcer()?.textContent).toBe("Sage answered."));
  });

  it("never announces an answer a history rebuild brought back", async () => {
    const { transport } = await answered("en");
    await waitFor(() => expect(announcer()?.textContent).toBe("Sage answered."));
    act(() => transport.replayGone());
    await waitFor(() => expect(screen.queryByText("Order 1042 ships tomorrow.")).toBeTruthy());
    await waitFor(() => expect(announcer()?.textContent ?? "").toBe(""));
  });
});
