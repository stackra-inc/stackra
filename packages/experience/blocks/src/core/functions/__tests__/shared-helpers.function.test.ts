/**
 * Stackra file contract:
 * Purpose: tests of the helpers the web and native assistant share (STA-3327): `assistantIdentityOf` names the
 *          assistant from the product's words or the catalogue's and keeps only this page's starters;
 *          `decisionFieldsOf` formats an amount exactly in the reader's layout and lists field changes; `askQuestionOf`
 *          and `askReplyOf` turn an ask into one question and back, dropping blanks into a skip; `toolCallOf` maps tool
 *          states and cuts long values; `actionPressOf` keeps the web's navigation and link rules; `answerChartOf` keeps
 *          gaps as gaps; `tableItemsOf` keys rows by place and aligns numbers to the end; `unifiedDiff` signs lines.
 * Boundary: unit tier, pure; the translator is a stand-in that echoes the key and its values.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 3, 18, 21, 23 and 31, amendment of 2026-12-05).
 */
import type { AssistantPublicConfig, AskPart, DecisionRequest } from "@stackra/ai/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { actionPressOf } from "#core/functions/action-press-of.function";
import { askQuestionOf } from "#core/functions/ask-question-of.function";
import { askReplyOf } from "#core/functions/ask-reply-of.function";
import { assistantIdentityOf } from "#core/functions/assistant-identity-of.function";
import { answerChartOf } from "#core/functions/answer-chart-of.function";
import { decisionFieldsOf } from "#core/functions/decision-fields-of.function";
import { tableItemsOf } from "#core/functions/table-items-of.function";
import { toolCallOf } from "#core/functions/tool-call-of.function";
import { unifiedDiff } from "#core/functions/unified-diff.function";

/** A translator that echoes the key's last segment and its values. */
const t = (key: string, values?: Readonly<Record<string, unknown>>) => {
  const last = String(key).split(".").at(-1) ?? "";
  return values === undefined ? last : `${last}:${JSON.stringify(values)}`;
};

describe("assistantIdentityOf", () => {
  const config = {
    identity: {
      name: { en: "Sage", ar: "حكيم" },
      greeting: { en: "Hi" },
      starters: [
        { prompt: { en: "Late orders?" } },
        { route: "/settings", prompt: { en: "Password" } },
      ],
      disclosure: { label: { en: "Sage can be wrong." }, onEveryDraft: true },
      languages: { supported: ["en", "ar"], default: "en", detectPerMessage: false },
    },
  } as unknown as AssistantPublicConfig;

  it("names the assistant in the reader's language and keeps this page's starters", () => {
    const identity = assistantIdentityOf(config, "/orders", "ar-SA", t as never);
    expect(identity.name).toBe("حكيم");
    expect(identity.greeting).toBe("Hi");
    expect(identity.starters).toEqual([{ id: "0", prompt: "Late orders?", icon: undefined }]);
  });

  it("falls back to the catalogue's neutral words outside a provider", () => {
    const identity = assistantIdentityOf(undefined, undefined, "en", t as never);
    expect(identity.name).toBe("name");
    expect(identity.disclosure).toBe('disclaimer:{"name":"name"}');
  });
});

describe("decisionFieldsOf", () => {
  it("formats the amount exactly and lists each field change", () => {
    const decision = {
      kind: "approval",
      token: "apr_1",
      expiresAt: "2999-01-01T00:00:00Z",
      undoable: true,
      preview: {
        amount: { value: "12345678901234.10", currency: "EUR" },
        diff: [{ path: "status", before: "open", after: "closed" }],
      },
    } as unknown as DecisionRequest;
    const fields = decisionFieldsOf(decision, "en", t as never);
    expect(fields[0]?.value).toBe("€12,345,678,901,234.10");
    expect(fields[1]).toEqual({
      label: "status",
      value: 'diff_change:{"before":"open","after":"closed"}',
    });
  });
});

describe("askQuestionOf and askReplyOf", () => {
  it("offers Yes and No for a yes or no ask", () => {
    const ask = { askId: "a1", question: "Ship?", mode: "yes_no" } as AskPart;
    expect(askQuestionOf(ask, t as never)).toMatchObject({ kind: "single", isRequired: true });
    expect(askQuestionOf(ask, t as never).options?.map((option) => option.value)).toEqual([
      "yes",
      "no",
    ]);
  });

  it("replies with text, values or a skip, never blank entries", () => {
    const text = { askId: "a1", question: "Why?", mode: "text" } as AskPart;
    expect(askQuestionOf(text, t as never)).not.toHaveProperty("options");
    expect(askReplyOf(text, { answer: "  because  " })).toEqual({
      askId: "a1",
      text: "  because  ",
    });
    expect(askReplyOf(text, { answer: "   " })).toEqual({ askId: "a1", skip: true });
    const many = {
      askId: "a2",
      question: "Which?",
      mode: "multiple",
      options: [],
    } as unknown as AskPart;
    expect(askReplyOf(many, { answer: ["a", " ", "b"] })).toEqual({
      askId: "a2",
      values: ["a", "b"],
    });
  });
});

describe("toolCallOf", () => {
  it("maps the state, lists the input and cuts long output", () => {
    const view = toolCallOf({
      type: "tool-refund",
      state: "output-available",
      input: { order: 1042 },
      output: "x".repeat(600),
    });
    expect(view.title).toBe("refund");
    expect(view.status).toBe("done");
    expect(view.fields).toEqual([{ label: "order", value: "1042" }]);
    expect(view.output).toHaveLength(501);
  });

  it("treats an unknown state as running", () => {
    expect(toolCallOf({ type: "dynamic-tool", toolName: "lookup", state: "new" }).status).toBe(
      "running",
    );
  });
});

describe("actionPressOf", () => {
  const host = {
    navigate: vi.fn(),
    allowedOrigins: ["https://help.example.com"],
    openRecord: vi.fn(),
    runPageAction: vi.fn(),
    pageActions: ["export"],
  };

  it("opens an app path and names an allowed external host", () => {
    actionPressOf({ action: "navigate", target: "/orders/1" }, host)?.press();
    expect(host.navigate).toHaveBeenCalledWith("/orders/1");
    expect(
      actionPressOf({ action: "navigate", target: "https://help.example.com/a" }, host)?.external,
    ).toBe("help.example.com");
  });

  it.each([
    { action: "navigate", target: "javascript:alert(1)" },
    { action: "navigate", target: "https://evil.example.com" },
    { action: "open_record", target: "/orders/1" },
    { action: "page_action", target: "delete" },
    { action: "prompt", target: "hello" },
  ] as const)("draws no button for $action $target", (item) => {
    expect(actionPressOf(item, host)).toBeUndefined();
  });
});

describe("answerChartOf, tableItemsOf and unifiedDiff", () => {
  it("keeps a missing point as a gap and labels the axis with its unit", () => {
    const chart = answerChartOf({
      kind: "bar",
      x: "Month",
      unit: "EUR",
      series: [{ label: "Sales", points: [1, "—"] }],
    } as never);
    expect(chart.data).toEqual([
      { x: "1", s0: 1 },
      { x: "2", s0: null },
    ]);
    expect(chart.label).toBe("Month (EUR)");
    expect(chart.points[1]).toEqual({ at: 2, y: null, group: "Sales" });
  });

  it("keys rows by place and aligns money to the end", () => {
    const table = tableItemsOf({
      columns: [
        { key: "id", label: "Id" },
        { key: "total", label: "Total", kind: "money" },
      ],
      rows: [["1042", 40]],
    } as never);
    expect(table.items).toEqual([{ id: "row-0", cells: { id: "1042", total: "40" } }]);
    expect(table.columns.map((column) => [column.isRowHeader, column.align])).toEqual([
      [true, "start"],
      [false, "end"],
    ]);
  });

  it("signs each non-empty line", () => {
    expect(unifiedDiff("a\n\nb\n", "c\n")).toBe("- a\n- b\n+ c");
  });
});
