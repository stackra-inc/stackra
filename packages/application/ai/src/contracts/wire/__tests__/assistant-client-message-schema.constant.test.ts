/**
 * Stackra file contract:
 * Purpose: fixture tests of `ASSISTANT_CLIENT_MESSAGE_SCHEMA`: each of the six client messages is accepted in its
 *          valid form (a `hello` with a version 1 page context too) and survives a JSON round trip unchanged; a message with an unknown type or an extra key, a
 *          resume with a negative `after`, a `send` with empty or over-long text, too many attachments, an attachment
 *          id that is not a well-formed store key (a store key such as `att/<uuid>` passes) or an unknown mode, a
 *          `change` without its note, a note over 2,000 characters, and a `reply` with no form or two forms are
 *          refused.
 * Boundary: test only; fixtures are plain objects, no transport.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 11, 12, 18 and 23, and the Enforcement of 1.3).
 */
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import type { AskReply } from "#contracts/types/ask-reply.type";
import { ASSISTANT_CLIENT_MESSAGE_SCHEMA } from "#contracts/wire/assistant-client-message-schema.constant";
import type { AssistantClientMessage } from "#contracts/wire/assistant-client-message.type";

/** A value sent over the wire and read back: JSON text encoded to bytes and decoded again. */
const overTheWire = (value: unknown): unknown =>
  JSON.parse(new TextDecoder().decode(new TextEncoder().encode(JSON.stringify(value))));

/** A valid instance of every client message. */
const VALID: readonly AssistantClientMessage[] = [
  { type: "hello", threadId: null },
  { type: "hello", threadId: "thr_1", after: 41 },
  {
    type: "hello",
    threadId: "thr_1",
    pageContext: {
      v: 1,
      locale: "en",
      app: "console",
      route: "order_detail",
      params: { orderId: "1042" },
    },
  },
  {
    type: "send",
    clientId: "c_1",
    text: "How many orders today?",
    attachments: [{ id: "fil_1", name: "photo.png", mediaType: "image/png", bytes: 2048 }],
    mode: "ask",
  },
  {
    type: "send",
    clientId: "c_2",
    text: "Read this",
    attachments: [
      {
        id: "att/0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0",
        name: "plan.pdf",
        mediaType: "application/pdf",
        bytes: 4096,
      },
    ],
    mode: "ask",
  },
  { type: "hello", threadId: null, ticket: "tkt_one_use" },
  { type: "hello", threadId: "thr_1", history: true },
  { type: "decide", token: "apr_1", decision: "approve" },
  { type: "decide", token: "apr_1", decision: "change", note: "Make it Monday" },
  { type: "decide", token: "apr_1", decision: "reject", note: "Not now" },
  { type: "reply", askId: "ask_1", values: ["north"] },
  { type: "reply", askId: "ask_1", text: "The north branch" },
  { type: "reply", askId: "ask_1", skip: true },
  { type: "stop" },
  { type: "ping" },
];

/** Refused messages, each with why. */
const REFUSED: readonly (readonly [string, unknown])[] = [
  ["unknown type", { type: "answer", askId: "ask_1", values: ["x"] }],
  ["extra key", { type: "stop", tenantId: "ten_1" }],
  ["negative after", { type: "hello", threadId: "thr_1", after: -1 }],
  [
    "a page context without its version",
    {
      type: "hello",
      threadId: null,
      pageContext: { locale: "en", app: "a", route: "r", params: {} },
    },
  ],
  ["fractional after", { type: "hello", threadId: "thr_1", after: 1.5 }],
  ["id with a space", { type: "hello", threadId: "thr 1" }],
  ["empty text", { type: "send", clientId: "c", text: "", attachments: [], mode: "ask" }],
  [
    "text over the bound",
    { type: "send", clientId: "c", text: "x".repeat(20_001), attachments: [], mode: "ask" },
  ],
  [
    "eleven attachments",
    {
      type: "send",
      clientId: "c",
      text: "hi",
      mode: "ask",
      attachments: Array.from({ length: 11 }, (_, index) => ({
        id: `fil_${index}`,
        name: "a.txt",
        mediaType: "text/plain",
        bytes: 1,
      })),
    },
  ],
  ["unknown mode", { type: "send", clientId: "c", text: "hi", attachments: [], mode: "chat" }],
  [
    "an attachment id that walks out of the store",
    {
      type: "send",
      clientId: "c",
      text: "hi",
      mode: "ask",
      attachments: [{ id: "att/../secret", name: "a.txt", mediaType: "text/plain", bytes: 1 }],
    },
  ],
  ["change without a note", { type: "decide", token: "apr_1", decision: "change" }],
  ["a blank note", { type: "decide", token: "apr_1", decision: "change", note: "   " }],
  ["unknown decision", { type: "decide", token: "apr_1", decision: "approved" }],
  [
    "note over 2,000",
    { type: "decide", token: "apr_1", decision: "reject", note: "x".repeat(2001) },
  ],
  ["reply with no form", { type: "reply", askId: "ask_1" }],
  ["reply with two forms", { type: "reply", askId: "ask_1", values: ["a"], text: "a" }],
  ["reply with skip false", { type: "reply", askId: "ask_1", skip: false }],
];

describe("ASSISTANT_CLIENT_MESSAGE_SCHEMA", () => {
  it("accepts every client message and round-trips it through JSON unchanged", () => {
    for (const message of VALID) {
      const parsed = ASSISTANT_CLIENT_MESSAGE_SCHEMA.parse(overTheWire(message));
      expect(parsed).toEqual(message);
    }
  });

  it.each(REFUSED)("refuses a message: %s", (_why, message) => {
    expect(ASSISTANT_CLIENT_MESSAGE_SCHEMA.safeParse(message).success).toBe(false);
  });

  it("carries an AskReply in the reply message", () => {
    expectTypeOf<
      Omit<Extract<AssistantClientMessage, { type: "reply" }>, "type">
    >().toExtend<AskReply>();
  });
});
