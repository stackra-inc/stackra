/**
 * Stackra file contract:
 * Purpose: the scripted scenarios of phase 1 (ADR 0538 decision 39, plan step 1.9), each run end to end through the
 *          mock transport and the assistant client, with the answer text streamed by the AI SDK's own mock language
 *          model through `streamText(...).toUIMessageStream()`: an ask answered with blocks (which the server side
 *          validates with `validateDocument` and catalogue v1), an approval (decide, then the run goes on), an
 *          `ask_user` question (reply, then the run goes on), refusals (busy, then a fatal one), and a dropped socket
 *          (every chunk applied once, in order).
 * Boundary: test only; in process, no network, no key, no real model.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 12, 18, 22, 23 and 39).
 */
import { ExperienceKind } from "@stackra/experience/contracts";
import { validateDocument } from "@stackra/experience";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { simulateReadableStream, streamText } from "ai";
import type { UIMessageChunk } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { vi } from "vitest";

import { answerBlocks } from "#answer/functions/answer-blocks.function";
import { createAssistantClient } from "#client/functions/create-assistant-client.function";
import { createMockTransport } from "#client/functions/create-mock-transport.function";
import type { MockOutput } from "#client/types/mock-output.type";
import type { MockTransportOptions } from "#client/types/mock-transport-options.type";

/** The usage the mock model reports. */
const USAGE = {
  inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 5, text: 5, reasoning: undefined },
};

/**
 * The UI stream chunks of the AI SDK mock model saying `text`, as mock server outputs.
 *
 * @yields one mock output per UI message stream chunk, up to but not including `finish`.
 */
async function* modelSays(text: string): AsyncIterable<MockOutput> {
  const model = new MockLanguageModelV4({
    doStream: {
      stream: simulateReadableStream({
        chunks: [
          { type: "text-start", id: "t1" },
          { type: "text-delta", id: "t1", delta: text },
          { type: "text-end", id: "t1" },
          { type: "finish", finishReason: { unified: "stop", raw: undefined }, usage: USAGE },
        ],
      }),
    },
  });
  for await (const chunk of streamText({ model, prompt: "scenario" }).toUIMessageStream()) {
    if (chunk.type !== "finish") yield { chunk };
  }
}

/** A `data-blocks` part, validated on the server side before it is sent (decision 22). */
function blocksPart(): MockOutput {
  const blocks = [{ id: "k1", block: "answer.kpi", props: { label: "Late orders", value: 3 } }];
  expect(validateDocument(blocks, { kind: ExperienceKind.Answer, blocks: answerBlocks() })).toEqual(
    [],
  );
  return { chunk: { type: "data-blocks", data: { v: 1, catalogue: "1.0", blocks } } };
}

/** A client over a mock server, the chunks it applied and the client messages the server heard. */
async function run(respond: MockTransportOptions["respond"]) {
  const heard: string[] = [];
  const transport = createMockTransport({
    respond: (message, context) => {
      heard.push(message.type);
      return respond(message, context);
    },
  });
  const client = createAssistantClient({ transport });
  const chunks: UIMessageChunk[] = [];
  client.onChunk((chunk) => chunks.push(chunk));
  client.open("thr_1");
  await vi.advanceTimersByTimeAsync(1);
  return { client, transport, chunks, heard };
}

/** Lets the mock's outputs flow. */
const flow = async (): Promise<void> => {
  await vi.advanceTimersByTimeAsync(100);
};

/** The text an answer streamed. */
const textOf = (chunks: readonly UIMessageChunk[]): string =>
  chunks.flatMap((chunk) => (chunk.type === "text-delta" ? [chunk.delta] : [])).join("");

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("phase 1 scenarios on the mock transport", () => {
  it("answers an ask with text and one validated data-blocks part", async () => {
    const { client, chunks } = await run(async function* (message) {
      if (message.type !== "send") return;
      yield* modelSays("Three orders are late.");
      yield blocksPart();
      yield { chunk: { type: "finish" } };
    });
    client.send({ text: "Which orders are late?" });
    await flow();
    expect(textOf(chunks)).toBe("Three orders are late.");
    expect(chunks.filter((chunk) => chunk.type === "data-blocks")).toHaveLength(1);
    expect(client.getSnapshot().state).toBe("idle");
  });

  it("parks on an approval, and goes on after the press", async () => {
    const decision = {
      kind: "approval",
      token: "apr_1",
      expiresAt: "2026-12-05T10:15:00Z",
      undoable: false,
    } as const;
    const { client, chunks, heard } = await run(async function* (message) {
      if (message.type === "send") {
        yield { chunk: { type: "tool-approval-request", approvalId: "apr_1", toolCallId: "c1" } };
        yield { state: { status: "waiting_approval", decisions: [decision] } };
      }
      if (message.type === "decide" && message.decision === "approve") {
        yield { state: { status: "running", decisions: [] } };
        yield* modelSays("Refunded.");
        yield { chunk: { type: "finish" } };
        yield { state: { status: "completed", decisions: [] } };
      }
    });
    client.send({ text: "Refund order 1042", mode: "act" });
    await flow();
    expect(client.getSnapshot()).toMatchObject({
      state: "waiting_decision",
      decisions: [decision],
    });
    client.decide({ token: "apr_1", decision: "approve" });
    await flow();
    expect(textOf(chunks)).toBe("Refunded.");
    expect(client.getSnapshot()).toMatchObject({ state: "idle", decisions: [] });
    expect(heard).toEqual(["send", "decide"]);
  });

  it("asks the person back, and goes on with the reply", async () => {
    const decision = {
      kind: "ask",
      token: "ask_1",
      expiresAt: "2026-12-05T10:15:00Z",
      undoable: true,
    } as const;
    const { client, chunks } = await run(async function* (message) {
      if (message.type === "send") {
        yield {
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
        };
        yield { state: { status: "waiting_approval", decisions: [decision] } };
      }
      if (message.type === "reply" && message.values?.[0] === "north") {
        yield { state: { status: "running", decisions: [] } };
        yield* modelSays("North has two late orders.");
        yield { chunk: { type: "finish" } };
        yield { state: { status: "completed", decisions: [] } };
      }
    });
    client.send({ text: "Late orders by branch" });
    await flow();
    expect(client.getSnapshot().decisions).toEqual([decision]);
    client.reply({ askId: "ask_1", values: ["north"] });
    await flow();
    expect(textOf(chunks)).toBe("North has two late orders.");
    expect(client.getSnapshot().state).toBe("idle");
  });

  it("shows a busy refusal, then closes on a fatal one", async () => {
    const { client, transport } = await run(function* () {
      yield { refused: "busy" };
    });
    client.send({ text: "Again" });
    await flow();
    expect(client.getSnapshot()).toMatchObject({ state: "error", refusal: "busy" });
    transport.refuse("disabled");
    expect(client.getSnapshot()).toMatchObject({ state: "closed", refusal: "disabled" });
  });

  it("survives a dropped socket: every chunk applied once, in order", async () => {
    const words = ["One ", "two ", "three ", "four."];
    const transport = createMockTransport({
      delay: 10,
      overReplay: 2,
      respond: function* (message) {
        if (message.type !== "send") return;
        for (const word of words) yield { chunk: { type: "text-delta", id: "t1", delta: word } };
        yield { chunk: { type: "finish" } };
      },
    });
    const client = createAssistantClient({ transport });
    const chunks: UIMessageChunk[] = [];
    client.onChunk((chunk) => chunks.push(chunk));
    client.open("thr_1");
    await vi.advanceTimersByTimeAsync(10);
    client.send({ text: "Count to four" });
    await vi.advanceTimersByTimeAsync(25);
    transport.drop();
    await vi.advanceTimersByTimeAsync(200);
    expect(textOf(chunks)).toBe("One two three four.");
    expect(chunks.filter((chunk) => chunk.type === "finish")).toHaveLength(1);
    expect(transport.lastSeq).toBe(transport.stored);
  });
});
