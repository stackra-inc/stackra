/**
 * Stackra file contract:
 * Purpose: fake-fetch tests of `createSseTransport`, the fallback transport: the stream request carries the thread
 *          and `after`; the `hello` and each write are POSTed; server-sent events are delivered in `seq` order and SSE
 *          comments skipped; a dropped stream resumes after the last `seq` with no duplicate; an HTTP refusal closes
 *          it for good; a write while not open is refused.
 * Boundary: test only; a fake fetch with hand-fed streams, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 12 and 13, and the Enforcement of 1.7).
 */
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { createSseTransport } from "#client/functions/create-sse-transport.function";
import type { AssistantServerMessage } from "#contracts/wire/assistant-server-message.type";

/** One open stream request the test feeds. */
interface Stream {
  readonly url: string;
  readonly push: (text: string) => void;
  readonly end: () => void;
}

/** A fake fetch: GETs open hand-fed streams, POSTs are recorded. */
function fakeFetch(status = 200, failWrites = false) {
  const streams: Stream[] = [];
  const posts: unknown[] = [];
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === "POST") {
      const posted = JSON.parse(String(init.body)) as { readonly type: string };
      posts.push(posted);
      return new Response(null, { status: failWrites && posted.type !== "hello" ? 502 : 202 });
    }
    if (status !== 200) return new Response(null, { status });
    const encoder = new TextEncoder();
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({ start: (c) => void (controller = c) });
    streams.push({
      url,
      push: (text) => controller.enqueue(encoder.encode(text)),
      end: () => controller.close(),
    });
    return new Response(body, { status: 200 });
  });
  return { fetch: fetch as unknown as typeof globalThis.fetch, streams, posts };
}

/** An SSE event carrying one chunk with its `seq`. */
const event = (seq: number): string =>
  `data: ${JSON.stringify({ type: "chunk", seq, runId: "run_1", chunk: { type: "text-delta", id: "t", delta: "x" } })}\n\n`;

/** The server's first event. */
const READY = `data: ${JSON.stringify({ type: "ready", threadId: "thr_1", streamId: "str_1" })}\n\n`;

/** Lets pending promises settle. */
const settle = async (): Promise<void> => {
  for (let index = 0; index < 10; index += 1) await vi.advanceTimersByTimeAsync(0);
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createSseTransport", () => {
  it("streams in seq order, skips comments, and POSTs the hello and writes", async () => {
    const { fetch, streams, posts } = fakeFetch();
    const transport = createSseTransport({ url: "https://app.test/sse", fetch, random: () => 1 });
    const delivered: AssistantServerMessage[] = [];
    transport.subscribe((message) => delivered.push(message));
    expect(transport.send({ type: "stop" })).toBe(false);
    transport.connect({ threadId: "thr_1" });
    await settle();
    expect(streams[0]?.url).toBe("https://app.test/sse?threadId=thr_1&after=0");
    expect(posts).toEqual([]);
    streams[0]?.push(READY);
    await settle();
    expect(posts).toEqual([{ type: "hello", threadId: "thr_1", history: true }]);
    expect(transport.status).toBe("open");
    streams[0]?.push(`: keep-alive\n\n${event(1)}${event(2).slice(0, 20)}`);
    streams[0]?.push(event(2).slice(20));
    await settle();
    expect(delivered.flatMap((message) => ("seq" in message ? [message.seq] : []))).toEqual([1, 2]);
    expect(transport.send({ type: "stop" })).toBe(true);
    await settle();
    expect(posts.at(-1)).toEqual({ type: "stop" });
  });

  it("resumes a dropped stream after the last seq, with no duplicate", async () => {
    const { fetch, streams } = fakeFetch();
    const transport = createSseTransport({ url: "https://app.test/sse", fetch, random: () => 1 });
    const delivered: number[] = [];
    transport.subscribe((message) => "seq" in message && delivered.push(message.seq));
    transport.connect({ threadId: "thr_1" });
    await settle();
    streams[0]?.push(event(1) + event(2));
    streams[0]?.end();
    await settle();
    expect(transport.status).toBe("reconnecting");
    await vi.advanceTimersByTimeAsync(625);
    await settle();
    expect(streams[1]?.url).toBe("https://app.test/sse?threadId=thr_1&after=2");
    streams[1]?.push(event(2) + event(3));
    await settle();
    expect(delivered).toEqual([1, 2, 3]);
  });

  it("closes for good on an HTTP refusal", async () => {
    const { fetch, streams } = fakeFetch(401);
    const transport = createSseTransport({ url: "https://app.test/sse", fetch });
    transport.connect({ threadId: null });
    await settle();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(transport.status).toBe("closed");
    expect(transport.refusal).toBe("unauthenticated");
    expect(streams).toHaveLength(0);
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
  });

  it("reads CRLF framing (M2)", async () => {
    const { fetch, streams } = fakeFetch();
    const transport = createSseTransport({ url: "https://app.test/sse", fetch });
    const delivered: number[] = [];
    transport.subscribe((message) => "seq" in message && delivered.push(message.seq));
    transport.connect({ threadId: "thr_1" });
    await settle();
    streams[0]?.push(event(1).replaceAll("\n", "\r\n") + event(2).replaceAll("\n", "\r\n"));
    await settle();
    expect(delivered).toEqual([1, 2]);
  });

  it("reports a write whose POST fails as a refusal naming the message (M5)", async () => {
    const { fetch, streams } = fakeFetch(200, true);
    const transport = createSseTransport({ url: "https://app.test/sse", fetch });
    const refusals: unknown[] = [];
    transport.subscribe((message) => message.type === "refused" && refusals.push(message));
    transport.connect({ threadId: "thr_1" });
    await settle();
    streams[0]?.push(READY);
    await settle();
    expect(transport.send({ type: "decide", token: "apr_1", decision: "approve" })).toBe(true);
    await settle();
    expect(refusals).toEqual([{ type: "refused", code: "write_failed", ref: "apr_1" }]);
  });

  it("sends the ticket in a header, names the stream on every POST, and skips an oversized event (R4, R1)", async () => {
    const seen: RequestInit[] = [];
    const { fetch, streams, posts } = fakeFetch();
    const spy = (async (url: string, init?: RequestInit) => {
      seen.push(init ?? {});
      return fetch(url, init);
    }) as typeof globalThis.fetch;
    const transport = createSseTransport({
      url: "https://app.test/sse",
      fetch: spy,
      ticket: () => "tkt_9",
    });
    const delivered: number[] = [];
    transport.subscribe((message) => "seq" in message && delivered.push(message.seq));
    transport.connect({ threadId: "thr_1" });
    await settle();
    expect(seen[0]?.headers).toMatchObject({ "x-assistant-ticket": "tkt_9" });
    expect(streams[0]?.url).not.toContain("tkt_9");
    streams[0]?.push(READY);
    await settle();
    expect(seen[1]?.headers).toMatchObject({ "x-assistant-stream": "str_1" });
    streams[0]?.push(event(1));
    streams[0]?.push(
      `data: {"type":"chunk","seq":2,"runId":"run_1","chunk":{"type":"text-delta","id":"t","delta":"${"x".repeat(2_100_000)}`,
    );
    streams[0]?.push('"}}\n\n' + event(3));
    await settle();
    expect(delivered).toEqual([1, 3]);
    expect(streams).toHaveLength(1);
    expect(posts).toHaveLength(1);
  });
});
