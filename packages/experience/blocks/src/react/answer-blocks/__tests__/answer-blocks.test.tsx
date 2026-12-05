/**
 * Stackra file contract:
 * Purpose: proves `AnswerBlocks` draws every catalogue v1 block through `DocumentRenderer`, in light and dark and in
 *          English and Arabic (right to left), each under its own `data-slot`; hands each verb to the host (a follow-up
 *          prompt, a record, a route, a page action, a form's action, an artifact, a widget, a guide) and draws no
 *          control for a verb the host lacks; draws an unresolved reference as an em dash; and shows "part of this
 *          answer couldn't be shown" for a node the renderer refuses or a catalogue it does not know.
 *          The model's form id stays off the DOM, and table rows never collide with an `id` column (review L2, L5).
 * Boundary: jsdom with real HeroUI, React Aria, `@stackra/i18n` and `@stackra/experience`'s web renderer; the host's
 *           verbs are spies. No network, no model.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (decisions 21, 22 and 32, amendment of 2026-12-05); ADR 0060 (light, dark,
 *                     RTL).
 */
// @vitest-environment jsdom
import type { AnswerNode, BlocksPart } from "@stackra/ai/contracts";
import { afterEach, beforeAll, describe, expect, it } from "@stackra/testing";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { vi } from "vitest";

import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { AnswerBlocks } from "#react/answer-blocks/answer-blocks";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import type { AssistantHost } from "#react/assistant-host/assistant-host.type";

/** The shared fixture's parts this file uses. */
const { renderIn } = ASSISTANT_FIXTURE;

/** One sample node of each catalogue v1 block, with the text it must show. */
const SAMPLES: readonly (readonly [AnswerNode, string])[] = [
  [
    {
      block: "answer.kpi",
      props: { label: "Late orders", value: 3, change: { value: 1, direction: "up" } },
    },
    "Late orders",
  ],
  [
    {
      block: "answer.kpi_group",
      props: {
        items: [
          { label: "Open", value: 12 },
          { label: "Shipped", value: 40 },
        ],
      },
    },
    "Shipped",
  ],
  [
    {
      block: "answer.chart",
      props: {
        kind: "bar",
        x: "Week",
        categories: ["W1", "W2"],
        series: [{ label: "Orders", points: [4, 6] }],
      },
    },
    "",
  ],
  [
    {
      block: "answer.table",
      props: {
        columns: [
          { key: "order", label: "Order", kind: "text" },
          { key: "total", label: "Total", kind: "money" },
        ],
        rows: [["1042", "40.00"]],
      },
    },
    "1042",
  ],
  [
    {
      block: "answer.record_list",
      props: { items: [{ handle: "r1", title: "Order 1042", status: "Late" }] },
    },
    "Order 1042",
  ],
  [
    { block: "answer.properties", props: { items: [{ label: "Customer", value: "Mona" }] } },
    "Mona",
  ],
  [
    {
      block: "answer.timeline",
      props: { items: [{ at: "2026-12-04T10:00:00Z", title: "Packed" }] },
    },
    "Packed",
  ],
  [
    { block: "answer.steps", props: { items: [{ title: "Find the orders", state: "done" }] } },
    "Find the orders",
  ],
  [
    {
      block: "answer.alert",
      props: { tone: "warning", title: "Two ship late", body: "Stock arrives Monday." },
    },
    "Two ship late",
  ],
  [
    {
      block: "answer.form",
      props: {
        id: "f1",
        actionKey: "orders.order.refund@1",
        values: { amount: "40.00" },
        submitLabel: "Refund",
      },
    },
    "40.00",
  ],
  [
    {
      block: "answer.actions",
      props: { items: [{ label: "Open order", action: "open_record", target: "r1" }] },
    },
    "Open order",
  ],
  [
    {
      block: "answer.suggestions",
      props: { items: [{ label: "Which ship today?", prompt: "Which orders ship today?" }] },
    },
    "Which ship today?",
  ],
  [
    {
      block: "answer.draft",
      props: { channel: "email", subject: "Your order", body: "Your order ships tomorrow." },
    },
    "Your order ships tomorrow.",
  ],
  [{ block: "answer.code", props: { language: "ts", code: "const late = 3;" } }, "late"],
  [
    { block: "answer.diff", props: { files: [{ path: "notes.md", before: "old", after: "new" }] } },
    "notes.md",
  ],
  [
    {
      block: "answer.artifact",
      props: { artifactId: "a1", name: "late-orders.csv", kind: "csv", version: 1, bytes: 2048 },
    },
    "late-orders.csv",
  ],
  [{ block: "answer.widget_ref", props: { widgetKey: "orders.late" } }, "Open in the dashboard"],
  [
    {
      block: "answer.guide",
      props: { anchor: "orders.filters", title: "Filter late orders", steps: ["Open Filters"] },
    },
    "Filter late orders",
  ],
  [{ block: "answer.no_source", props: { reason: "no_tool_result" } }, "No source"],
];

/** Every host verb, as spies. */
const host = (): Required<AssistantHost> & { readonly prompt: (text: string) => void } => ({
  navigate: vi.fn(),
  openRecord: vi.fn(),
  runPageAction: vi.fn(),
  runAction: vi.fn(),
  openFile: vi.fn(),
  openArtifact: vi.fn(),
  openWidget: vi.fn(),
  startGuide: vi.fn(),
  allowedOrigins: [],
  pageActions: ["orders.export"],
  prompt: vi.fn(),
});

/** A part of the given nodes. */
const part = (...blocks: AnswerNode[]): BlocksPart => ({ v: 1, catalogue: "1.0", blocks });

/** `node` under the host's verbs. */
const hosted = (
  verbs: AssistantHost & { readonly prompt?: (text: string) => void },
  node: ReactNode,
) => <AssistantHostContext.Provider value={verbs}>{node}</AssistantHostContext.Provider>;

beforeAll(() => {
  // jsdom has no layout: the charts measure their box through ResizeObserver.
  globalThis.ResizeObserver ??= class {
    observe() {}

    unobserve() {}

    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(() => {
  cleanup();
});

describe("AnswerBlocks", () => {
  for (const locale of ["en", "ar"] as const)
    for (const scheme of ["light", "dark"] as const)
      it(`draws every catalogue block in ${locale}, ${scheme}`, async () => {
        const { container } = await renderIn(
          locale,
          <div className={scheme} data-theme={scheme}>
            {hosted(host(), <AnswerBlocks part={part(...SAMPLES.map(([node]) => node))} />)}
          </div>,
        );
        expect(container.querySelector("[data-slot=answer-not-shown]")).toBeNull();
        for (const [node, text] of SAMPLES) {
          const slot = node.block.replace("answer.", "answer-").replaceAll("_", "-");
          expect(container.querySelector(`[data-slot="${slot}"]`), node.block).toBeTruthy();
          if (text !== "" && locale === "en") expect(container.textContent).toContain(text);
        }
        expect(container.querySelector("[dir=rtl]") !== null).toBe(locale === "ar");
      });

  it("hands each verb to the host", async () => {
    const verbs = host();
    await renderIn(
      "en",
      hosted(
        verbs,
        <AnswerBlocks
          part={part(
            {
              block: "answer.suggestions",
              props: { items: [{ label: "Ship today?", prompt: "Which ship today?" }] },
            },
            {
              block: "answer.actions",
              props: {
                items: [
                  { label: "Open order", action: "open_record", target: "r1" },
                  { label: "Go to orders", action: "navigate", target: "/orders" },
                  { label: "Export", action: "page_action", target: "orders.export" },
                ],
              },
            },
            {
              block: "answer.form",
              props: {
                id: "f",
                actionKey: "orders.order.refund@1",
                values: { amount: "40" },
                submitLabel: "Refund",
              },
            },
            {
              block: "answer.artifact",
              props: { artifactId: "a1", name: "late.csv", kind: "csv", version: 1, bytes: 10 },
            },
            {
              block: "answer.widget_ref",
              props: { widgetKey: "orders.late", filters: { status: "late" } },
            },
            { block: "answer.guide", props: { anchor: "orders.filters", title: "Filter" } },
          )}
        />,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Ship today?" }));
    expect(verbs.prompt).toHaveBeenCalledWith("Which ship today?");
    fireEvent.click(screen.getByRole("button", { name: "Open order" }));
    expect(verbs.openRecord).toHaveBeenCalledWith("r1");
    fireEvent.click(screen.getByRole("button", { name: "Go to orders" }));
    expect(verbs.navigate).toHaveBeenCalledWith("/orders");
    fireEvent.click(screen.getByRole("button", { name: "Export" }));
    expect(verbs.runPageAction).toHaveBeenCalledWith("orders.export");
    fireEvent.click(screen.getByRole("button", { name: "Refund" }));
    expect(verbs.runAction).toHaveBeenCalledWith("orders.order.refund@1", { amount: "40" });
    fireEvent.click(screen.getByRole("button", { name: "Open in the dashboard" }));
    expect(verbs.openWidget).toHaveBeenCalledWith("orders.late", { status: "late" });
    fireEvent.click(screen.getByRole("button", { name: "Show me" }));
    expect(verbs.startGuide).toHaveBeenCalledWith("orders.filters");
  });

  it("draws no control for a verb the host lacks", async () => {
    await renderIn(
      "en",
      hosted(
        {},
        <AnswerBlocks
          part={part(
            {
              block: "answer.actions",
              props: { items: [{ label: "Open order", action: "open_record", target: "r1" }] },
            },
            {
              block: "answer.form",
              props: {
                id: "f",
                actionKey: "orders.order.refund@1",
                values: { a: "1" },
                submitLabel: "Refund",
              },
            },
            {
              block: "answer.suggestions",
              props: { items: [{ label: "Ship today?", prompt: "Which ship today?" }] },
            },
          )}
        />,
      ),
    );
    expect(screen.queryByRole("button", { name: "Open order" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Refund" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Ship today?" })).toBeNull();
  });

  it("draws an unresolved reference as an em dash", async () => {
    await renderIn(
      "en",
      <AnswerBlocks
        part={part({
          block: "answer.properties",
          props: { items: [{ label: "Total", value: { ref: { call: "c1", path: "total" } } }] },
        })}
      />,
    );
    expect(screen.getByText("—")).toBeTruthy();
    expect(screen.queryByText(/c1|total\b/)).toBeNull();
  });

  it("shows a part not shown for a refused node or an unknown catalogue", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { unmount } = await renderIn(
      "en",
      <AnswerBlocks part={part({ block: "answer.kpi", props: { label: "x" } })} />,
    );
    expect(screen.getByRole("alert").textContent).toBe("Part of this answer couldn't be shown.");
    unmount();
    await renderIn(
      "en",
      <AnswerBlocks
        part={
          {
            ...part({ block: "answer.kpi", props: { label: "x", value: 1 } }),
            catalogue: "2.0",
          } as unknown as BlocksPart
        }
      />,
    );
    expect(screen.getByRole("alert").textContent).toBe("Part of this answer couldn't be shown.");
  });

  it("keeps the model's form id off the DOM and table rows apart from an id column", async () => {
    const { container } = await renderIn(
      "en",
      <AnswerBlocks
        part={part(
          {
            block: "answer.form",
            props: {
              id: "root",
              actionKey: "orders.order.refund@1",
              values: { a: "1" },
              submitLabel: "Go",
            },
          },
          {
            block: "answer.table",
            props: {
              columns: [{ key: "id", label: "Id", kind: "text" }],
              rows: [["same"], ["same"]],
            },
          },
        )}
      />,
    );
    const form = container.querySelector("[data-slot=answer-form]");
    expect(form?.getAttribute("data-form")).toBe("root");
    expect(form?.id).not.toBe("root");
    expect(document.getElementById("root")).toBeNull();
    expect(screen.getAllByRole("row")).toHaveLength(3);
  });
});
