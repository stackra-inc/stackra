/**
 * Stackra file contract:
 * Purpose: tests of `createAssistantClient` and `toChatTransport` over the mock transport: a send streams and
 *          finishes; the snapshot follows the run state and its decisions; decide, reply and stop reach the server; a
 *          send is refused while busy or not connected; a dropped connection replays the stored chunks after the last
 *          `seq` with no duplicate; a fatal refusal closes the client; and the `useChat` bridge streams one answer's
 *          chunks, ends on `finish`, turns a refused send into one `error` chunk, and stops on abort.
 * Boundary: test only; the in-memory mock transport, no network, no model.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 12, 15, 18 and 23).
 */
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import type { UIMessage, UIMessageChunk } from "ai";
import { vi } from "vitest";

import { createAssistantClient } from "#client/functions/create-assistant-client.function";
import { createMockTransport } from "#client/functions/create-mock-transport.function";
import { toChatTransport } from "#client/functions/to-chat-transport.function";
import type { MockOutput } from "#client/types/mock-output.type";
import type { AssistantRunState } from "#contracts/wire/assistant-run-state.type";

/** The scripted answer to a send: a short text, then finish. */
const ANSWER: readonly MockOutput[] = [
  { state: { status: "running", decisions: [] } },
  { chunk: { type: "start" } },
  { chunk: { type: "text-start", id: "t" } },
  { chunk: { type: "text-delta", id: "t", delta: "Twelve orders." } },
  { chunk: { type: "text-end", id: "t" } },
  { chunk: { type: "finish" } },
  { state: { status: "completed", decisions: [] } },
];

/** Every client message the mock server heard. */
let heard: string[] = [];

/** A connected client over a mock server answering with `outputs`. */
async function connected(outputs: readonly MockOutput[] = ANSWER) {
  const transport = createMockTransport({
    respond: (message) => {
      heard.push(message.type);
      return message.type === "send" ? outputs : [];
    },
  });
  const client = createAssistantClient({ transport });
  client.open("thr_1");
  await vi.advanceTimersByTimeAsync(1);
  return { client, transport };
}

/** Lets the mock's outputs flow. */
const flow = async (): Promise<void> => {
  await vi.advanceTimersByTimeAsync(50);
};

beforeEach(() => {
  heard = [];
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createAssistantClient", () => {
  it("streams a send to the end and follows the run state", async () => {
    const { client } = await connected();
    expect(client.getSnapshot().state).toBe("idle");
    const chunks: string[] = [];
    client.onChunk((chunk) => chunks.push(chunk.type));
    expect(client.send({ text: "  How many orders?  " })).toMatchObject({
      ok: true,
      text: "How many orders?",
    });
    expect(client.getSnapshot().state).toBe("streaming");
    expect(client.send({ text: "again" })).toEqual({ ok: false, reason: "busy" });
    await flow();
    expect(chunks).toEqual(["start", "text-start", "text-delta", "text-end", "finish"]);
    expect(client.getSnapshot()).toMatchObject({ state: "idle", runId: undefined, decisions: [] });
  });

  it("shows a waiting decision, and sends decide, reply and stop", async () => {
    const decision = {
      kind: "approval",
      token: "apr_1",
      expiresAt: "2999-01-01T00:00:00Z",
      undoable: false,
    } as const;
    const { client } = await connected([
      { chunk: { type: "tool-approval-request", approvalId: "apr_1", toolCallId: "c1" } },
      { state: { status: "waiting_approval", decisions: [decision] } },
    ]);
    client.send({ text: "Refund order 1042", mode: "act" });
    await flow();
    expect(client.getSnapshot()).toMatchObject({
      state: "waiting_decision",
      decisions: [decision],
    });
    expect(client.decide({ token: "apr_1", decision: "change", note: "Half only" })).toBe(true);
    expect(client.reply({ askId: "ask_1", values: ["north"] })).toBe(true);
    expect(client.stop()).toBe(true);
    await flow();
    expect(heard).toEqual(["send", "decide", "reply", "stop"]);
  });

  it("replays after a drop with no duplicate, and refuses a send while reconnecting", async () => {
    const { client, transport } = await connected();
    const deltas: string[] = [];
    client.onChunk((chunk) => chunk.type === "text-delta" && deltas.push(chunk.delta));
    client.send({ text: "How many orders?" });
    await vi.advanceTimersByTimeAsync(0);
    transport.drop();
    expect(client.getSnapshot().state).toBe("connecting");
    expect(client.send({ text: "hello?" })).toEqual({ ok: false, reason: "offline" });
    await flow();
    expect(deltas).toEqual(["Twelve orders."]);
    expect(transport.lastSeq).toBe(transport.stored);
    expect(client.getSnapshot().state).toBe("idle");
  });

  it("closes on a fatal refusal and keeps the code", async () => {
    const { client, transport } = await connected();
    transport.refuse("unauthenticated");
    expect(client.getSnapshot()).toMatchObject({ state: "closed", refusal: "unauthenticated" });
    expect(client.send({ text: "hi" })).toEqual({ ok: false, reason: "closed" });
  });
});

/** Reads a chunk stream to its end. */
const read = async (stream: ReadableStream<UIMessageChunk>): Promise<UIMessageChunk[]> => {
  const chunks: UIMessageChunk[] = [];
  const reader = stream.getReader();
  for (;;) {
    const next = reader.read();
    await flow();
    const { done, value } = await next;
    if (done) return chunks;
    chunks.push(value);
  }
};

/** A user message. */
const user = (text: string): UIMessage => ({
  id: "m1",
  role: "user",
  parts: [{ type: "text", text }],
});

describe("createAssistantClient after review", () => {
  it("sends a pressed decision once, and a refusal naming it does not fail the turn (M4)", async () => {
    const decision = {
      kind: "approval",
      token: "apr_1",
      expiresAt: "2999-01-01T00:00:00Z",
      undoable: false,
    } as const;
    const transport = createMockTransport({
      respond: (message) =>
        message.type === "send"
          ? [{ state: { status: "waiting_approval", decisions: [decision] } }]
          : message.type === "decide"
            ? [{ refused: "decision_used" }]
            : [],
    });
    const client = createAssistantClient({ transport });
    client.open("thr_1");
    await vi.advanceTimersByTimeAsync(1);
    client.send({ text: "Refund order 1042", mode: "act" });
    await flow();
    expect(client.decide({ token: "apr_1", decision: "approve" })).toBe(true);
    expect(client.decide({ token: "apr_1", decision: "approve" })).toBe(false);
    await flow();
    expect(client.getSnapshot()).toMatchObject({
      state: "waiting_decision",
      refusal: "decision_used",
    });
  });

  it("drops expired decisions, and returns false for an invalid answer instead of throwing (L4)", async () => {
    const expired = {
      kind: "approval",
      token: "apr_2",
      expiresAt: "2000-01-01T00:00:00Z",
      undoable: false,
    } as const;
    const { client } = await connected([
      { state: { status: "waiting_approval", decisions: [expired] } },
    ]);
    client.send({ text: "Refund" });
    await flow();
    expect(client.getSnapshot().decisions).toEqual([]);
    expect(client.decide({ token: "apr_3", decision: "change" })).toBe(false);
  });

  it("starts over when another thread opens (H3)", async () => {
    const { client } = await connected();
    let resets = 0;
    client.onReset(() => (resets += 1));
    client.send({ text: "How many orders?" });
    await flow();
    client.open("thr_2");
    expect(resets).toBe(1);
    expect(client.getSnapshot()).toMatchObject({
      threadId: "thr_2",
      decisions: [],
      runId: undefined,
    });
  });

  it("learns a new thread's id from the server (H2)", async () => {
    const transport = createMockTransport({ respond: () => [] });
    const client = createAssistantClient({ transport });
    client.open(null);
    await vi.advanceTimersByTimeAsync(1);
    expect(client.getSnapshot().threadId).toBe("thr_mock");
  });
});

describe("createAssistantClient after the re-review", () => {
  it("shows an error for a skipped state, never hiding it (R2)", async () => {
    const { client } = await connected([
      { state: { status: "nope", decisions: [] } as unknown as Omit<AssistantRunState, "runId"> },
    ]);
    const kinds: string[] = [];
    client.onSkipped((kind) => kinds.push(kind));
    client.send({ text: "Hello" });
    await flow();
    expect(kinds).toEqual(["state"]);
    expect(client.getSnapshot().state).toBe("error");
  });

  it("releases a pressed decision when the server refuses it as busy (R4)", async () => {
    const decision = {
      kind: "approval",
      token: "apr_1",
      expiresAt: "2999-01-01T00:00:00Z",
      undoable: false,
    } as const;
    const transport = createMockTransport({
      respond: (message) =>
        message.type === "send"
          ? [{ state: { status: "waiting_approval", decisions: [decision] } }]
          : message.type === "decide"
            ? [{ refused: "busy" }]
            : [],
    });
    const client = createAssistantClient({ transport });
    client.open("thr_1");
    await vi.advanceTimersByTimeAsync(1);
    client.send({ text: "Refund", mode: "act" });
    await flow();
    expect(client.decide({ token: "apr_1", decision: "approve" })).toBe(true);
    await flow();
    expect(client.decide({ token: "apr_1", decision: "approve" })).toBe(true);
  });
});

describe("toChatTransport", () => {
  it("streams one answer's chunks for useChat and ends on finish", async () => {
    const { client } = await connected();
    const stream = await toChatTransport(client).sendMessages({
      trigger: "submit-message",
      chatId: "thr_1",
      messageId: undefined,
      messages: [user("How many orders?")],
      abortSignal: undefined,
      body: { mode: "ask" },
    });
    expect((await read(stream)).map((chunk) => chunk.type)).toEqual([
      "start",
      "text-start",
      "text-delta",
      "text-end",
      "finish",
    ]);
    expect(await toChatTransport(client).reconnectToStream({ chatId: "thr_1" })).toBeNull();
  });

  it("ends with one error chunk when the send is refused, and stops on abort", async () => {
    const { client } = await connected([{ chunk: { type: "start" } }]);
    const bridge = toChatTransport(client);
    const empty = await bridge.sendMessages({
      trigger: "submit-message",
      chatId: "thr_1",
      messageId: undefined,
      messages: [user("   ")],
      abortSignal: undefined,
    });
    expect(await read(empty)).toEqual([{ type: "error", errorText: "empty" }]);
    const abort = new AbortController();
    const running = await bridge.sendMessages({
      trigger: "submit-message",
      chatId: "thr_1",
      messageId: undefined,
      messages: [user("Late orders?")],
      abortSignal: abort.signal,
    });
    await flow();
    abort.abort();
    expect((await read(running)).map((chunk) => chunk.type)).toEqual(["start"]);
    expect(heard).toEqual(["send", "stop"]);
  });

  it("ends the open stream with part_not_shown when a chunk is skipped, and stops listening once detached (R2, L-c)", async () => {
    const { client } = await connected([
      { chunk: { type: "start" } },
      { chunk: { type: "data-orders", data: {} } as unknown as UIMessageChunk },
      { chunk: { type: "finish" } },
    ]);
    const bridge = toChatTransport(client);
    const stream = await bridge.sendMessages({
      trigger: "submit-message",
      chatId: "thr_1",
      messageId: undefined,
      messages: [user("Orders?")],
      abortSignal: undefined,
    });
    expect(await read(stream)).toEqual([
      { type: "start" },
      { type: "error", errorText: "part_not_shown" },
    ]);
    let orphans = 0;
    bridge.onOrphan(() => (orphans += 1));
    bridge.attach()();
    client.send({ text: "Again" });
    await flow();
    expect(orphans).toBe(0);
  });
});
