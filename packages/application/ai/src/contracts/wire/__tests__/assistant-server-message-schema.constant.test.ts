/**
 * Stackra file contract:
 * Purpose: fixture tests of `ASSISTANT_SERVER_MESSAGE_SCHEMA`: a sequenced `chunk` (text, tool, approval request and
 *          each of the four data parts) and `state` are accepted and round-trip through JSON unchanged, as are
 *          `refused` and `pong`, which carry no `seq`; a `seq` below 1 or missing, a `refused` with a `seq`, an unknown
 *          refusal code, a chunk type the kit does not accept (a product's own data part), an unsafe link, an over-long
 *          error text, a page block or failing catalogue props in an answer, an answer nested nine deep
 *          and a data part whose data fails its own schema are refused.
 * Boundary: test only; fixtures are plain objects, no transport.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 10, 11, 12 and 22, and the Enforcement of 1.3).
 */
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import { ASSISTANT_SERVER_MESSAGE_SCHEMA } from "#contracts/wire/assistant-server-message-schema.constant";
import type { AssistantEnvelope } from "#contracts/wire/assistant-envelope.type";
import type { AssistantServerMessage } from "#contracts/wire/assistant-server-message.type";

/** A value sent over the wire and read back: JSON text encoded to bytes and decoded again. */
const overTheWire = (value: unknown): unknown =>
  JSON.parse(new TextDecoder().decode(new TextEncoder().encode(JSON.stringify(value))));

/** A valid `data-blocks` part's data. */
const BLOCKS = {
  v: 1,
  catalogue: "1.0",
  blocks: [{ id: "k1", block: "answer.kpi", props: { label: "Orders", value: 12 } }],
};

/** A `chunk` envelope around `chunk`. */
function chunkOf(chunk: unknown): unknown {
  return { type: "chunk", seq: 1, runId: "run_1", chunk };
}

/** An answer node nested `depth` deep (`answer.alert` boxes around one `answer.kpi`). */
function nested(depth: number): unknown {
  return depth === 1
    ? { block: "answer.kpi", props: { label: "Orders", value: 1 } }
    : { block: "answer.alert", props: { tone: "info", title: "x" }, children: [nested(depth - 1)] };
}

/** A valid instance of every server message. */
const VALID: readonly unknown[] = [
  { type: "chunk", seq: 1, runId: "run_1", chunk: { type: "start" } },
  { type: "chunk", seq: 2, runId: "run_1", chunk: { type: "text-delta", id: "t1", delta: "Hi" } },
  {
    type: "chunk",
    seq: 3,
    runId: "run_1",
    chunk: { type: "tool-approval-request", approvalId: "apr_1", toolCallId: "c1" },
  },
  { type: "chunk", seq: 4, runId: "run_1", chunk: { type: "data-blocks", data: BLOCKS } },
  {
    type: "chunk",
    seq: 5,
    runId: "run_1",
    chunk: {
      type: "data-ask",
      data: {
        askId: "ask_1",
        question: "Which branch?",
        mode: "single",
        options: [
          { value: "north", label: "North" },
          { value: "south", label: "South" },
        ],
      },
    },
  },
  {
    type: "chunk",
    seq: 6,
    runId: "run_1",
    chunk: { type: "data-scope", data: { checked: ["Orders today"], notChecked: [], changed: [] } },
  },
  {
    type: "chunk",
    seq: 7,
    runId: "run_2",
    chunk: {
      type: "data-run-event",
      data: { runId: "run_2", kind: "step_started", at: "2026-12-05T10:00:00Z" },
    },
  },
  {
    type: "state",
    seq: 8,
    state: {
      runId: "run_2",
      status: "waiting_approval",
      decisions: [
        { kind: "approval", token: "apr_1", expiresAt: "2026-12-05T10:15:00Z", undoable: false },
      ],
    },
  },
  { type: "refused", code: "busy" },
  { type: "refused", code: "decision_used", ref: "apr_1" },
  { type: "ready", threadId: "thr_9" },
  { type: "ready", threadId: "thr_9", streamId: "str_1" },
  {
    type: "history",
    threadId: "thr_9",
    upTo: 12,
    turns: [
      { id: "c_1", role: "user", text: "Late orders?" },
      { id: "m_1", role: "assistant", text: "Three.", blocks: BLOCKS },
    ],
  },
  chunkOf({ type: "file", url: "store:files/f1.png", mediaType: "image/png" }),
  chunkOf({ type: "error", errorText: "x".repeat(600) }),
  { type: "pong" },
  chunkOf({ type: "data-tamo-table", data: { columns: [], rows: [] } }),
  chunkOf({ type: "source-url", sourceId: "s", url: "https://example.com/a" }),
  chunkOf({ type: "file", url: "/files/f1", mediaType: "image/png" }),
  chunkOf({ type: "data-blocks", data: { ...BLOCKS, blocks: [nested(8)] } }),
];

/** Refused messages, each with why. */
const REFUSED: readonly (readonly [string, unknown])[] = [
  ["seq 0", { type: "chunk", seq: 0, runId: "run_1", chunk: { type: "start" } }],
  ["no seq", { type: "state", state: { runId: "run_1", status: "running", decisions: [] } }],
  [
    "a state without its decisions",
    { type: "state", seq: 1, state: { runId: "run_1", status: "running" } },
  ],
  ["refused with a seq", { type: "refused", seq: 3, code: "busy" }],
  ["unknown refusal", { type: "refused", code: "nope" }],
  [
    "unknown run status",
    { type: "state", seq: 1, state: { runId: "run_1", status: "paused", decisions: [] } },
  ],
  [
    "an old Tamo part that is not an object",
    { type: "chunk", seq: 1, runId: "run_1", chunk: { type: "data-tamo-table", data: "rows" } },
  ],
  [
    "a javascript: source",
    chunkOf({ type: "source-url", sourceId: "s", url: "javascript:alert(1)" }),
  ],
  [
    "a backslash source that leaves the origin",
    chunkOf({ type: "source-url", sourceId: "s", url: "/\\evil.example/invoice.pdf" }),
  ],
  [
    "a protocol-relative source",
    chunkOf({ type: "source-url", sourceId: "s", url: "//evil.example/a" }),
  ],
  [
    "a backslash file that leaves the origin",
    chunkOf({ type: "file", url: "/\\evil.example/a.png", mediaType: "image/png" }),
  ],
  [
    "a protocol-relative file",
    chunkOf({ type: "file", url: "//evil.test/a.png", mediaType: "image/png" }),
  ],
  ["an error text over 10,000", chunkOf({ type: "error", errorText: "x".repeat(10_001) })],
  [
    "a page block in an answer",
    chunkOf({ type: "data-blocks", data: { ...BLOCKS, blocks: [{ block: "web.hero" }] } }),
  ],
  [
    "catalogue props that fail",
    chunkOf({
      type: "data-blocks",
      data: { ...BLOCKS, blocks: [{ block: "answer.kpi", props: { label: "x" } }] },
    }),
  ],
  [
    "an answer nested nine deep",
    chunkOf({ type: "data-blocks", data: { ...BLOCKS, blocks: [nested(9)] } }),
  ],
  ["a ready with no thread", { type: "ready" }],
  [
    "a data: file",
    chunkOf({ type: "file", url: "data:image/png;base64,AAAA", mediaType: "image/png" }),
  ],
  [
    "a history turn from the system",
    { type: "history", threadId: "t", upTo: 1, turns: [{ id: "x", role: "system", text: "" }] },
  ],
  [
    "product data part",
    { type: "chunk", seq: 1, runId: "run_1", chunk: { type: "data-orders", data: {} } },
  ],
  [
    "blocks of an unknown catalogue",
    {
      type: "chunk",
      seq: 1,
      runId: "run_1",
      chunk: { type: "data-blocks", data: { ...BLOCKS, catalogue: "2.0" } },
    },
  ],
  [
    "a node with markup",
    {
      type: "chunk",
      seq: 1,
      runId: "run_1",
      chunk: {
        type: "data-blocks",
        data: { ...BLOCKS, blocks: [{ block: "answer.kpi", html: "<b>" }] },
      },
    },
  ],
  [
    "a single ask with one option",
    {
      type: "chunk",
      seq: 1,
      runId: "run_1",
      chunk: {
        type: "data-ask",
        data: { askId: "a", question: "?", mode: "single", options: [{ value: "x", label: "X" }] },
      },
    },
  ],
  [
    "a text ask with options",
    {
      type: "chunk",
      seq: 1,
      runId: "run_1",
      chunk: {
        type: "data-ask",
        data: {
          askId: "a",
          question: "?",
          mode: "text",
          options: [
            { value: "x", label: "X" },
            { value: "y", label: "Y" },
          ],
        },
      },
    },
  ],
  [
    "a scope line of seven",
    {
      type: "chunk",
      seq: 1,
      runId: "run_1",
      chunk: {
        type: "data-scope",
        data: { checked: Array(7).fill("x"), notChecked: [], changed: [] },
      },
    },
  ],
];

describe("ASSISTANT_SERVER_MESSAGE_SCHEMA", () => {
  it("accepts every server message and round-trips it through JSON unchanged", () => {
    for (const message of VALID) {
      const parsed = ASSISTANT_SERVER_MESSAGE_SCHEMA.parse(overTheWire(message));
      expect(parsed).toEqual(message);
    }
  });

  it.each(REFUSED)("refuses a message: %s", (_why, message) => {
    expect(ASSISTANT_SERVER_MESSAGE_SCHEMA.safeParse(message).success).toBe(false);
  });

  it("types the sequenced envelope as chunk and state only", () => {
    expectTypeOf<AssistantEnvelope["type"]>().toEqualTypeOf<"chunk" | "state">();
    expectTypeOf<AssistantEnvelope["seq"]>().toEqualTypeOf<number>();
    expectTypeOf<
      Exclude<AssistantServerMessage["type"], AssistantEnvelope["type"]>
    >().toEqualTypeOf<"ready" | "history" | "refused" | "pong">();
  });
});
