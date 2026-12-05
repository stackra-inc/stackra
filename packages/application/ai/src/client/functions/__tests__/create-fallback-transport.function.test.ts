/**
 * Stackra file contract:
 * Purpose: tests of `createFallbackTransport` over the real transports (review finding H1): a real socket transport
 *          whose sockets fail before opening hands over to a real SSE transport after two failed attempts, with no
 *          status put in by hand; the SSE stream resumes after the primary's `seq`, including a primary that started
 *          from `after` (M6), and shows no duplicate; a socket that once opened is never replaced.
 * Boundary: test only; a fake WebSocket and a fake fetch under the real transport core, fake timers, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 13, and the Enforcement of 1.7).
 */
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { createFallbackTransport } from "#client/functions/create-fallback-transport.function";
import { createSocketTransport } from "#client/functions/create-socket-transport.function";
import { createSseTransport } from "#client/functions/create-sse-transport.function";
import type { SocketLike } from "#client/types/socket-like.type";

/** A fake WebSocket the test drives by hand. */
class FakeSocket implements SocketLike {
  static all: FakeSocket[] = [];

  readonly listeners = new Map<string, ((event: { data?: unknown; code?: number }) => void)[]>();

  readonly addEventListener = (
    type: string,
    listener: (event: { data?: unknown; code?: number }) => void,
  ): void => {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  };

  readonly send = (_data: string): void => undefined;

  readonly close = (_code?: number): void => undefined;

  readyState = 0;

  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }

  /** Tells the listeners of `type`. */
  emit(type: string, event: { data?: unknown; code?: number } = {}): void {
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }
}

/** A fake fetch whose stream requests stay open and are recorded. */
function fakeFetch() {
  const urls: string[] = [];
  const pushes: ((text: string) => void)[] = [];
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === "POST") return new Response(null, { status: 202 });
    urls.push(url);
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start: (controller) => void pushes.push((text) => controller.enqueue(encoder.encode(text))),
    });
    return new Response(body, { status: 200 });
  });
  return { fetch: fetch as unknown as typeof globalThis.fetch, urls, pushes };
}

/** An SSE event of a state message with `seq`. */
const event = (seq: number): string =>
  `data: ${JSON.stringify({ type: "state", seq, state: { runId: "run_1", status: "running", decisions: [] } })}\n\n`;

beforeEach(() => {
  FakeSocket.all = [];
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createFallbackTransport", () => {
  it("hands over to SSE after two failed socket attempts, from the real transports' own notices", async () => {
    const sse = fakeFetch();
    const transport = createFallbackTransport(
      () => createSocketTransport({ url: "wss://a.test", WebSocket: FakeSocket, random: () => 0 }),
      (after) => createSseTransport({ url: "https://a.test/sse", fetch: sse.fetch, after }),
    );
    const delivered: number[] = [];
    transport.subscribe((message) => "seq" in message && delivered.push(message.seq));
    transport.connect({ threadId: "thr_1" });
    FakeSocket.all.at(-1)?.emit("close", { code: 1006 });
    await vi.advanceTimersByTimeAsync(500);
    expect(sse.urls).toHaveLength(0);
    FakeSocket.all.at(-1)?.emit("close", { code: 1006 });
    await vi.advanceTimersByTimeAsync(10);
    expect(sse.urls).toEqual(["https://a.test/sse?threadId=thr_1&after=0"]);
    sse.pushes[0]?.(event(1) + event(2));
    await vi.advanceTimersByTimeAsync(10);
    expect(transport.status).toBe("open");
    expect(delivered).toEqual([1, 2]);
  });

  it("resumes the fallback after a primary that started from after, with no duplicate", async () => {
    const sse = fakeFetch();
    const transport = createFallbackTransport(
      () =>
        createSocketTransport({
          url: "wss://a.test",
          WebSocket: FakeSocket,
          random: () => 0,
          after: 41,
        }),
      (after) => createSseTransport({ url: "https://a.test/sse", fetch: sse.fetch, after }),
      1,
    );
    const delivered: number[] = [];
    transport.subscribe((message) => "seq" in message && delivered.push(message.seq));
    transport.connect({ threadId: "thr_1" });
    FakeSocket.all.at(-1)?.emit("close", { code: 1006 });
    await vi.advanceTimersByTimeAsync(10);
    expect(sse.urls).toEqual(["https://a.test/sse?threadId=thr_1&after=41"]);
    sse.pushes[0]?.(event(41) + event(42));
    await vi.advanceTimersByTimeAsync(10);
    expect(delivered).toEqual([42]);
  });

  it("never replaces a socket that once opened", async () => {
    const sse = fakeFetch();
    const transport = createFallbackTransport(
      () => createSocketTransport({ url: "wss://a.test", WebSocket: FakeSocket, random: () => 0 }),
      (after) => createSseTransport({ url: "https://a.test/sse", fetch: sse.fetch, after }),
    );
    transport.connect({ threadId: "thr_1" });
    for (let drop = 0; drop < 4; drop += 1) {
      const socket = FakeSocket.all.at(-1);
      if (socket !== undefined) socket.readyState = 1;
      socket?.emit("open");
      socket?.emit("close", { code: 1006 });
      await vi.advanceTimersByTimeAsync(40_000);
    }
    expect(sse.urls).toHaveLength(0);
  });
});
