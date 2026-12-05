/**
 * Stackra file contract:
 * Purpose: fixture tests of catalogue v1 as data: `ANSWER_CATALOGUE` holds exactly the nineteen core keys of plan
 *          section 8.2 (without `answer.mcp_app`); each block's schema takes a valid props fixture and survives a JSON
 *          round trip; and each refuses props over its bounds, with an unknown key, or with a real id where a record
 *          handle belongs.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 21 and 22).
 */
import { describe, expect, it } from "@stackra/testing";

import { ANSWER_CATALOGUE } from "#contracts/answer/answer-catalogue.constant";

/** A value sent over the wire and read back: JSON text encoded to bytes and decoded again. */
const overTheWire = (value: unknown): unknown =>
  JSON.parse(new TextDecoder().decode(new TextEncoder().encode(JSON.stringify(value))));

/** A valid props fixture for every catalogue key. */
const VALID: Readonly<Record<keyof typeof ANSWER_CATALOGUE, unknown>> = {
  "answer.kpi": {
    label: "Orders today",
    value: 42,
    unit: "orders",
    change: { value: 5, direction: "up" },
    asOf: "10:00",
  },
  "answer.kpi_group": {
    items: [{ label: "Orders", value: { ref: { call: "c1", path: "count" } } }],
  },
  "answer.chart": {
    kind: "bar",
    x: "Day",
    categories: ["Mon", "Tue"],
    series: [{ label: "Orders", points: [3, 5] }],
  },
  "answer.table": {
    columns: [{ key: "order", label: "Order", kind: "text" }],
    rows: [["1042"]],
    more: "r3",
  },
  "answer.record_list": { items: [{ handle: "r1", title: "Order 1042", status: "Paid" }] },
  "answer.properties": { items: [{ label: "Status", value: "Paid" }] },
  "answer.timeline": { items: [{ at: "2026-12-05", title: "Shipped" }] },
  "answer.steps": { items: [{ title: "Check stock", state: "done" }] },
  "answer.alert": { tone: "warning", title: "Two orders are late" },
  "answer.form": {
    id: "f1",
    actionKey: "orders.order.cancel@1",
    values: { reason: "duplicate" },
    submitLabel: "Cancel order",
  },
  "answer.actions": { items: [{ label: "Open", action: "open_record", target: "r1" }] },
  "answer.suggestions": { items: [{ label: "Late orders", prompt: "Which orders are late?" }] },
  "answer.draft": { channel: "email", to: ["r2"], subject: "Your order", body: "Hello" },
  "answer.code": { language: "ts", code: "const a = 1;" },
  "answer.diff": { files: [{ path: "a.txt", before: "a", after: "b" }] },
  "answer.artifact": { artifactId: "art_1", name: "report", kind: "pdf", version: 1, bytes: 2048 },
  "answer.widget_ref": { widgetKey: "orders.late", filters: { days: 7 } },
  "answer.guide": { anchor: "orders.filters", title: "Filter by status", steps: ["Open filters"] },
  "answer.no_source": { reason: "no_matching_source" },
};

/** Refused props, each with its key and why. */
const REFUSED: readonly (readonly [keyof typeof ANSWER_CATALOGUE, string, unknown])[] = [
  ["answer.kpi", "an unknown key", { label: "x", value: 1, html: "<b>" }],
  [
    "answer.actions",
    "an open_record id",
    { items: [{ label: "Open", action: "open_record", target: "ord_9f2" }] },
  ],
  [
    "answer.actions",
    "a page_action URL",
    { items: [{ label: "Go", action: "page_action", target: "https://x" }] },
  ],
  ...[
    "javascript:alert(1)",
    "data:text/html,x",
    "//evil.example",
    "/\\evil.example",
    "orders.index",
  ].map(
    (target) =>
      [
        "answer.actions",
        `a navigate target ${target}`,
        { items: [{ label: "Open order", action: "navigate", target }] },
      ] as const,
  ),
  ["answer.kpi", "a label over 80", { label: "x".repeat(81), value: 1 }],
  [
    "answer.kpi_group",
    "seven items",
    { items: Array.from({ length: 7 }, () => ({ label: "x", value: 1 })) },
  ],
  [
    "answer.chart",
    "25 points",
    { kind: "bar", x: "d", series: [{ label: "s", points: Array(25).fill(1) }] },
  ],
  [
    "answer.chart",
    "an unknown kind",
    { kind: "radar", x: "d", series: [{ label: "s", points: [1] }] },
  ],
  ["answer.record_list", "a real id as handle", { items: [{ handle: "ord_01h2j3", title: "x" }] }],
  [
    "answer.table",
    "nine rows",
    {
      columns: [{ key: "a", label: "A", kind: "text" }],
      rows: Array.from({ length: 9 }, () => ["x"]),
    },
  ],
  [
    "answer.actions",
    "five buttons",
    { items: Array.from({ length: 5 }, () => ({ label: "x", action: "prompt", target: "y" })) },
  ],
  ["answer.alert", "a tone in colour only", { tone: "red", title: "x" }],
  [
    "answer.form",
    "a bad action key",
    { id: "f", actionKey: "Cancel!", values: {}, submitLabel: "Go" },
  ],
  [
    "answer.artifact",
    "a link instead of an id",
    { url: "https://x", name: "n", kind: "pdf", version: 1, bytes: 1 },
  ],
  ["answer.no_source", "free text as reason", { reason: "We found nothing." }],
];

describe("ANSWER_CATALOGUE", () => {
  it("holds the nineteen core keys of catalogue v1", () => {
    expect(Object.keys(ANSWER_CATALOGUE)).toEqual(Object.keys(VALID));
    expect(Object.keys(ANSWER_CATALOGUE)).toHaveLength(19);
    expect(Object.keys(ANSWER_CATALOGUE)).not.toContain("answer.mcp_app");
  });

  it("takes each block's valid props and round-trips them through JSON", () => {
    for (const [key, props] of Object.entries(VALID)) {
      const schema = ANSWER_CATALOGUE[key as keyof typeof ANSWER_CATALOGUE];
      expect(schema.parse(overTheWire(props))).toEqual(props);
    }
  });

  it.each(REFUSED)("refuses %s props with %s", (key, _why, props) => {
    expect(ANSWER_CATALOGUE[key].safeParse(props).success).toBe(false);
  });
});
