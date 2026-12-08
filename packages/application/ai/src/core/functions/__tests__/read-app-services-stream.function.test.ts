/**
 * Stackra file contract:
 * Purpose: unit tests of `readAppServicesStream` (STA-3635): the warnings go out first; the message id becomes
 *          response metadata; text and reasoning blocks pass through by id, split across chunk boundaries and CRLF
 *          lines; a part it does not know and a line that is not JSON are skipped; raw events go out only when asked;
 *          an error part makes the finish reason `error`; an answer that ends with no finish part gets an error (none
 *          added when it sent its own) and an `error` finish; nothing after `[DONE]` is read; a read that fails
 *          after the caller aborted errors the stream with the abort, not an error part.
 * Boundary: test only; the answer is a stream the test builds from strings.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); STA-3635.
 */
import { describe, expect, it } from "@stackra/testing";

import { readAppServicesStream } from "#core/functions/read-app-services-stream.function";
import type { LanguageModelV4StreamPart } from "#core/types/language-model-v4-stream-part.type";

/** A byte stream of `chunks`, one chunk per string. */
const bytes = (chunks: readonly string[]): ReadableStream<Uint8Array> => {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
};

/** Every part of `stream`. */
const all = async (stream: ReadableStream<LanguageModelV4StreamPart>) => {
  const parts: LanguageModelV4StreamPart[] = [];
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return parts;
    parts.push(value);
  }
};

/** One server-sent event of `part`. */
const sse = (part: unknown): string => `data: ${JSON.stringify(part)}\n\n`;

describe("readAppServicesStream", () => {
  it("passes text and reasoning through, across chunk boundaries, and finishes with the counts", async () => {
    const body = [
      sse({ type: "start", messageId: "msg_1" }),
      sse({ type: "reasoning-start", id: "r" }),
      sse({ type: "reasoning-delta", id: "r", delta: "think" }),
      sse({ type: "reasoning-end", id: "r" }),
      "data: not json\r\n\r\n",
      sse({ type: "data-progress", data: { step: 1 } }),
      sse({ type: "text-start", id: "t" }),
      sse({ type: "text-delta", id: "t", delta: "Hel" }) +
        sse({ type: "text-delta", id: "t", delta: "lo" }),
      sse({ type: "text-end", id: "t" }),
      sse({ type: "finish", messageMetadata: { inputTokens: 4, outputTokens: 2, credits: 1 } }),
      "data: [DONE]\n\n",
    ].join("");
    // Split mid-event, so a block is only read once it is whole.
    const chunks = [body.slice(0, 37), body.slice(37, 120), body.slice(120)];
    const parts = await all(
      readAppServicesStream(bytes(chunks), {
        warnings: [{ type: "unsupported", feature: "temperature" }],
        includeRaw: false,
      }),
    );
    expect(parts).toEqual([
      { type: "stream-start", warnings: [{ type: "unsupported", feature: "temperature" }] },
      { type: "response-metadata", id: "msg_1" },
      { type: "reasoning-start", id: "r" },
      { type: "reasoning-delta", id: "r", delta: "think" },
      { type: "reasoning-end", id: "r" },
      { type: "text-start", id: "t" },
      { type: "text-delta", id: "t", delta: "Hel" },
      { type: "text-delta", id: "t", delta: "lo" },
      { type: "text-end", id: "t" },
      {
        type: "finish",
        finishReason: { unified: "stop", raw: undefined },
        usage: {
          inputTokens: {
            total: 4,
            noCache: undefined,
            cacheRead: undefined,
            cacheWrite: undefined,
          },
          outputTokens: { total: 2, text: undefined, reasoning: undefined },
        },
        providerMetadata: { app_services: { credits: 1 } },
      },
    ]);
  });

  it("sends raw events when asked and marks an answer with an error part as failed", async () => {
    const parts = await all(
      readAppServicesStream(
        bytes([
          sse({ type: "error", errorText: "cut off" }),
          sse({ type: "finish", messageMetadata: { inputTokens: 1, outputTokens: 0 } }),
          "data: [DONE]\n\n",
          sse({ type: "text-delta", id: "late", delta: "never read" }),
        ]),
        { warnings: [], includeRaw: true },
      ),
    );
    expect(parts.map((part) => part.type)).toEqual([
      "stream-start",
      "raw",
      "error",
      "raw",
      "finish",
    ]);
    expect(parts.find((part) => part.type === "error")).toEqual({
      type: "error",
      error: "cut off",
    });
    const finish = parts.at(-1) as Extract<LanguageModelV4StreamPart, { type: "finish" }>;
    expect(finish.finishReason.unified).toBe("error");
    expect(finish.providerMetadata).toBeUndefined();
  });

  it("ends an answer with no finish part as an error", async () => {
    const parts = await all(
      readAppServicesStream(
        bytes([
          sse({ type: "text-start", id: "t" }),
          sse({ type: "text-delta", id: "t", delta: "Hi" }),
        ]),
        { warnings: [], includeRaw: false },
      ),
    );
    expect(parts.slice(-2).map((part) => part.type)).toEqual(["error", "finish"]);
    const finish = parts.at(-1) as Extract<LanguageModelV4StreamPart, { type: "finish" }>;
    expect(finish.finishReason.unified).toBe("error");
  });
  it("reports one error when a failed answer ends with no finish part", async () => {
    const parts = await all(
      readAppServicesStream(bytes([sse({ type: "error", errorText: "cut off" })]), {
        warnings: [],
        includeRaw: false,
      }),
    );
    expect(parts.map((part) => part.type)).toEqual(["stream-start", "error", "finish"]);
    const finish = parts.at(-1) as Extract<LanguageModelV4StreamPart, { type: "finish" }>;
    expect(finish.finishReason.unified).toBe("error");
  });

  it("hands the caller's abort on as it is instead of an answer that ended early", async () => {
    const caller = new AbortController();
    const cancelled = new DOMException("cancelled", "AbortError");
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(sse({ type: "text-start", id: "t" })));
      },
      pull(controller) {
        // The caller cancels while the answer is still streaming; the body then fails as fetch fails it.
        caller.abort(cancelled);
        controller.error(cancelled);
      },
    });
    const parts: LanguageModelV4StreamPart[] = [];
    const reader = readAppServicesStream(body, {
      warnings: [],
      includeRaw: false,
      abortSignal: caller.signal,
    }).getReader();
    const failure = await (async () => {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return undefined;
        parts.push(value);
      }
    })().catch((error: unknown) => error);
    expect(failure).toBe(cancelled);
    expect(parts.map((part) => part.type)).toEqual(["stream-start", "text-start"]);
  });
});
