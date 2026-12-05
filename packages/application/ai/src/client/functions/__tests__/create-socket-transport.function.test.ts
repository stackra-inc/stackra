/**
 * Stackra file contract:
 * Purpose: fake-socket tests of `createSocketTransport` (ADR 0538 Enforcement of 1.7): `hello` on open; delivery in
 *          `seq` order; a replay after a drop resumes after the last `seq` and shows no duplicate; a gap resumes at
 *          once; backoff doubles and stays under its cap; a refusal close is never retried; a write while not open is
 *          refused and never sent later; the heartbeat pings and drops a silent socket; and the online report takes
 *          the transport offline and back.
 * Boundary: test only; a fake WebSocket and fake timers, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 12 and 13, and the Enforcement of 1.7).
 */
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { createSocketTransport } from "#client/functions/create-socket-transport.function";
import type { Connectivity } from "#client/types/connectivity.type";
import type { SocketLike } from "#client/types/socket-like.type";
import type { AssistantServerMessage } from "#contracts/wire/assistant-server-message.type";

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

  readonly send = (data: string): void => {
    this.sent.push(JSON.parse(data));
  };

  readonly close = (code = 1000): void => {
    this.closedWith = code;
    this.readyState = 3;
  };

  readyState = 0;

  sent: unknown[] = [];

  closedWith: number | undefined;

  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }

  /** Tells the listeners of `type`. */
  emit(type: string, event: { data?: unknown; code?: number } = {}): void {
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }

  /** The server accepts the socket. */
  open(): void {
    this.readyState = 1;
    this.emit("open");
  }

  /** The server sends one message (or raw text). */
  push(message: unknown): void {
    this.emit("message", { data: typeof message === "string" ? message : JSON.stringify(message) });
  }

  /** The connection ends with `code`. */
  drop(code: number): void {
    this.readyState = 3;
    this.emit("close", { code });
  }
}

/** A report that goes nowhere, until the transport subscribes. */
const noReport = (_online: boolean): void => undefined;

/** The latest fake socket. */
const latest = (): FakeSocket => FakeSocket.all.at(-1) as FakeSocket;

/** A text chunk with its `seq`. */
const chunk = (seq: number): unknown => ({
  type: "chunk",
  seq,
  runId: "run_1",
  chunk: { type: "text-delta", id: "t", delta: `#${seq}` },
});

/** A transport, its fake socket class and the messages it delivered. */
function setup(connectivity?: Connectivity) {
  const transport = createSocketTransport({
    url: "wss://app.test/assistant",
    WebSocket: FakeSocket,
    connectivity,
    random: () => 1,
  });
  const delivered: AssistantServerMessage[] = [];
  transport.subscribe((message) => delivered.push(message));
  transport.connect({ threadId: "thr_1" });
  return { transport, delivered };
}

/** The `seq` of each delivered sequenced message. */
const seqs = (delivered: readonly AssistantServerMessage[]): number[] =>
  delivered.flatMap((message) => ("seq" in message ? [message.seq] : []));

beforeEach(() => {
  FakeSocket.all = [];
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createSocketTransport", () => {
  it("sends hello on open and delivers valid messages only", () => {
    const { transport, delivered } = setup();
    expect(transport.status).toBe("connecting");
    latest().open();
    expect(transport.status).toBe("open");
    expect(latest().sent).toEqual([{ type: "hello", threadId: "thr_1", history: true }]);
    latest().push(chunk(1));
    latest().push("not json");
    latest().push({
      type: "chunk",
      seq: 2,
      runId: "run_1",
      chunk: { type: "data-orders", data: {} },
    });
    expect(seqs(delivered)).toEqual([1]);
  });

  it("replays after the last seq on reconnect, with no duplicate", () => {
    const { transport, delivered } = setup();
    latest().open();
    latest().push(chunk(1));
    latest().push(chunk(2));
    latest().drop(1006);
    expect(transport.status).toBe("reconnecting");
    vi.advanceTimersByTime(625);
    expect(FakeSocket.all).toHaveLength(2);
    latest().open();
    expect(latest().sent[0]).toEqual({ type: "hello", threadId: "thr_1", after: 2 });
    latest().push(chunk(1));
    latest().push(chunk(2));
    latest().push(chunk(3));
    expect(seqs(delivered)).toEqual([1, 2, 3]);
    expect(transport.lastSeq).toBe(3);
  });

  it("heals a gap by resuming after the last applied seq, after the backoff", () => {
    const { delivered } = setup();
    latest().open();
    latest().push(chunk(1));
    latest().push(chunk(3));
    expect(FakeSocket.all[0]?.closedWith).toBe(4000);
    vi.advanceTimersByTime(625);
    expect(FakeSocket.all).toHaveLength(2);
    latest().open();
    expect(latest().sent[0]).toEqual({ type: "hello", threadId: "thr_1", after: 1 });
    latest().push(chunk(2));
    latest().push(chunk(3));
    expect(seqs(delivered)).toEqual([1, 2, 3]);
  });

  it("backs off by doubling, and never past its cap", () => {
    setup();
    const delays: number[] = [];
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const before = FakeSocket.all.length;
      latest().drop(1006);
      let waited = 0;
      while (FakeSocket.all.length === before) {
        vi.advanceTimersByTime(100);
        waited += 100;
      }
      delays.push(waited);
    }
    expect(delays.slice(0, 4)).toEqual([700, 1300, 2500, 5000]);
    expect(Math.max(...delays)).toBeLessThanOrEqual(37_500);
    expect(delays.at(-1)).toBe(37_500);
  });

  it("never retries after a refusal close, and keeps the refusal", () => {
    const { transport, delivered } = setup();
    latest().open();
    latest().push({ type: "refused", code: "unauthenticated" });
    latest().drop(4401);
    vi.advanceTimersByTime(120_000);
    expect(FakeSocket.all).toHaveLength(1);
    expect(transport.status).toBe("closed");
    expect(transport.refusal).toBe("unauthenticated");
    expect(delivered.at(-1)).toEqual({ type: "refused", code: "unauthenticated" });
  });

  it("refuses a write while not open, and never sends it later", () => {
    const { transport } = setup();
    expect(transport.send({ type: "stop" })).toBe(false);
    latest().open();
    latest().drop(1006);
    expect(transport.send({ type: "decide", token: "apr_1", decision: "approve" })).toBe(false);
    vi.advanceTimersByTime(625);
    latest().open();
    expect(latest().sent).toEqual([{ type: "hello", threadId: "thr_1", history: true }]);
    expect(transport.send({ type: "stop" })).toBe(true);
    expect(latest().sent.at(-1)).toEqual({ type: "stop" });
    expect(() => transport.send({ type: "decide", token: "apr_1", decision: "change" })).toThrow(
      TypeError,
    );
  });

  it("pings every 15 seconds and drops a socket silent for 50", () => {
    setup();
    latest().open();
    vi.advanceTimersByTime(15_000);
    expect(latest().sent.at(-1)).toEqual({ type: "ping" });
    vi.advanceTimersByTime(45_000);
    expect(FakeSocket.all[0]?.closedWith).toBe(4000);
    vi.advanceTimersByTime(625);
    expect(FakeSocket.all).toHaveLength(2);
    expect(FakeSocket.all[0]?.closedWith).toBe(4000);
  });

  it("goes offline on the host's report and reconnects when it is back", () => {
    let report: (online: boolean) => void = noReport;
    const { transport } = setup({
      subscribe: (listener) => {
        report = listener;
        return () => undefined;
      },
    });
    latest().open();
    report(false);
    expect(transport.status).toBe("offline");
    expect(transport.send({ type: "stop" })).toBe(false);
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(1);
    report(true);
    expect(FakeSocket.all).toHaveLength(2);
  });

  it("closes for good", () => {
    const { transport } = setup();
    latest().open();
    transport.close();
    expect(transport.status).toBe("closed");
    expect(FakeSocket.all[0]?.closedWith).toBe(1000);
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(1);
  });

  it("learns a new thread's id from ready, and resumes it by id after a drop (H2)", () => {
    const { transport } = setup();
    transport.connect({ threadId: null });
    latest().open();
    latest().push({ type: "ready", threadId: "thr_9" });
    latest().push(chunk(1));
    latest().drop(1006);
    vi.advanceTimersByTime(625);
    latest().open();
    expect(latest().sent[0]).toEqual({ type: "hello", threadId: "thr_9", after: 1 });
  });

  it("starts the gate over when another thread opens, and on replay_gone (H3)", () => {
    const { transport, delivered } = setup();
    latest().open();
    latest().push(chunk(1));
    latest().push(chunk(2));
    transport.connect({ threadId: "thr_2" });
    latest().open();
    expect(latest().sent[0]).toEqual({ type: "hello", threadId: "thr_2", history: true });
    latest().push(chunk(1));
    expect(seqs(delivered)).toEqual([1, 2, 1]);
    latest().drop(4410);
    expect(transport.status).toBe("reconnecting");
    vi.advanceTimersByTime(625);
    latest().open();
    expect(latest().sent[0]).toEqual({ type: "hello", threadId: "thr_2", history: true });
  });

  it("skips one refused chunk without a resync, and an oversized frame too (H4)", () => {
    const { transport, delivered } = setup();
    const skipped: number[] = [];
    transport.onNotice((notice) => notice.type === "skipped" && skipped.push(notice.seq));
    latest().open();
    latest().push(chunk(1));
    latest().push({
      type: "chunk",
      seq: 2,
      runId: "run_1",
      chunk: { type: "data-orders", data: {} },
    });
    latest().push(
      `{"type":"chunk","seq":3,"runId":"run_1","chunk":{"type":"text-delta","id":"t","delta":"${"x".repeat(1_000_001)}"}}`,
    );
    latest().push(chunk(4));
    expect(seqs(delivered)).toEqual([1, 4]);
    expect(skipped).toEqual([2, 3]);
    expect(FakeSocket.all).toHaveLength(1);
  });

  it("keeps backing off when the server accepts and closes at once, and reports failed attempts (L1, H1)", () => {
    const { transport } = setup();
    const attempts: string[] = [];
    transport.onNotice((notice) => notice.type === "attempt" && attempts.push(notice.outcome));
    latest().drop(1006);
    vi.advanceTimersByTime(625);
    latest().open();
    latest().drop(1011);
    vi.advanceTimersByTime(1249);
    expect(FakeSocket.all).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(FakeSocket.all).toHaveLength(3);
    expect(attempts).toEqual(["failed", "opened"]);
  });
});

describe("createSocketTransport authentication (M3)", () => {
  it("sends a single-use ticket in hello and passes subprotocols, never a token in the URL", async () => {
    const urls: [string, unknown][] = [];
    class Recording extends FakeSocket {
      constructor(url: string, protocols?: string | string[]) {
        super(url);
        urls.push([url, protocols]);
      }
    }
    const transport = createSocketTransport({
      url: "wss://app.test/assistant",
      WebSocket: Recording,
      protocols: ["stackra.assistant.v1"],
      ticket: () => Promise.resolve("tkt_1"),
    });
    transport.connect({ threadId: "thr_1" });
    latest().open();
    await vi.advanceTimersByTimeAsync(0);
    expect(urls).toEqual([["wss://app.test/assistant", ["stackra.assistant.v1"]]]);
    expect(latest().sent[0]).toEqual({
      type: "hello",
      threadId: "thr_1",
      history: true,
      ticket: "tkt_1",
    });
  });
});

/** The failed-attempt counts the transport reported. */
const failuresOf = (transport: ReturnType<typeof setup>["transport"]): number[] => {
  const failures: number[] = [];
  transport.onNotice(
    (notice) =>
      notice.type === "attempt" && notice.outcome === "failed" && failures.push(notice.failures),
  );
  return failures;
};

describe("createSocketTransport after the re-review", () => {
  it("does not reset the backoff on ready alone (R1)", () => {
    setup();
    latest().drop(1006);
    vi.advanceTimersByTime(625);
    latest().open();
    latest().push({ type: "ready", threadId: "thr_1" });
    latest().drop(1006);
    vi.advanceTimersByTime(1249);
    expect(FakeSocket.all).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(FakeSocket.all).toHaveLength(3);
  });

  it("counts every gap resync as a failure, with a growing backoff (R1)", () => {
    const { transport } = setup();
    const failures = failuresOf(transport);
    latest().open();
    latest().push(chunk(1));
    const waits: number[] = [];
    for (let round = 0; round < 5; round += 1) {
      latest().push(chunk(3));
      const before = FakeSocket.all.length;
      let waited = 0;
      while (FakeSocket.all.length === before) {
        vi.advanceTimersByTime(100);
        waited += 100;
      }
      waits.push(waited);
      latest().open();
    }
    expect(failures).toEqual([1, 2, 3, 4, 5]);
    expect(waits).toEqual([700, 1300, 2500, 5000, 10_000]);
  });

  it("skips a cut-off frame, a reordered oversized frame and a too-deep frame, without a gap (R1, L-a)", () => {
    const { transport, delivered } = setup();
    const skipped: number[] = [];
    transport.onNotice((notice) => notice.type === "skipped" && skipped.push(notice.seq));
    latest().open();
    latest().push(chunk(1));
    latest().push('{"type":"chunk","seq":2,"runId":"run_1","chunk":{"type":"text-del');
    latest().push(
      `{"runId":"run_1","seq":3,"type":"chunk","chunk":{"type":"text-delta","id":"t","delta":"${"x".repeat(1_000_001)}"}}`,
    );
    let deep: unknown = {};
    for (let level = 0; level < 70; level += 1) deep = { next: deep };
    latest().push({
      type: "chunk",
      seq: 4,
      runId: "run_1",
      chunk: { type: "text-delta", id: "t", delta: "x", deep },
    });
    latest().push(chunk(5));
    expect(seqs(delivered)).toEqual([1, 5]);
    expect(skipped).toEqual([2, 3, 4]);
    expect(FakeSocket.all).toHaveLength(1);
  });

  it("measures a frame in UTF-8 bytes (L-d)", () => {
    const { transport } = setup();
    const skipped: number[] = [];
    transport.onNotice((notice) => notice.type === "skipped" && skipped.push(notice.seq));
    latest().open();
    latest().push({
      type: "chunk",
      seq: 1,
      runId: "run_1",
      chunk: { type: "text-delta", id: "t", delta: "ع".repeat(600_000) },
    });
    expect(skipped).toEqual([1]);
  });

  it("counts a failed or slow ticket mint as a failed attempt, and mints once more after 4401 (R4)", async () => {
    let mints = 0;
    const transport = createSocketTransport({
      url: "wss://app.test/assistant",
      WebSocket: FakeSocket,
      random: () => 0,
      ticketTimeout: 1000,
      ticket: () => {
        mints += 1;
        return mints === 1
          ? Promise.reject(new Error("down"))
          : mints === 2
            ? new Promise<string>(() => {
                /* never settles */
              })
            : Promise.resolve(`tkt_${mints}`);
      },
    });
    const failures = failuresOf(transport);
    transport.connect({ threadId: "thr_1" });
    latest().open();
    await vi.advanceTimersByTimeAsync(0);
    expect(failures.at(-1)).toBe(1);
    await vi.advanceTimersByTimeAsync(500);
    latest().open();
    await vi.advanceTimersByTimeAsync(1000);
    expect(failures.at(-1)).toBe(2);
    await vi.advanceTimersByTimeAsync(1000);
    latest().open();
    await vi.advanceTimersByTimeAsync(0);
    expect(latest().sent[0]).toMatchObject({ type: "hello", ticket: "tkt_3" });
    latest().drop(4401);
    expect(transport.status).toBe("reconnecting");
    await vi.advanceTimersByTimeAsync(5000);
    latest().open();
    await vi.advanceTimersByTimeAsync(0);
    expect(latest().sent[0]).toMatchObject({ ticket: "tkt_4" });
    latest().drop(4401);
    expect(transport.status).toBe("closed");
  });
});
