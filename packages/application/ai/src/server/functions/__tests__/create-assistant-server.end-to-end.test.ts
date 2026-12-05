/**
 * Stackra file contract:
 * Purpose: end-to-end tests between phase 1's client (`createAssistantClient` over `createSocketTransport` and
 *          `createSseTransport`) and the assistant server, in process: a new thread is named and answered; a dropped
 *          socket resumes after its last `seq` with no duplicate chunk; a native client signs in with a minted ticket
 *          per connection; the SSE fallback carries the same answer.
 * Boundary: test only. `Date` is faked to the fixture's time (timers stay real), so a decision's expiry is judged
 *           alike on both sides. The sockets are an in-memory pipe from the client's `SocketLike` to
 *           `AssistantServer.accept`; SSE goes through a `fetch` that calls `AssistantServer.sse`. The model is AI
 *           SDK's mock; no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 11 to 15, 28 and 39).
 */
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { simulateReadableStream, type UIMessageChunk } from "ai";

import { createAssistantClient } from "#client/functions/create-assistant-client.function";
import { createSocketTransport } from "#client/functions/create-socket-transport.function";
import { createSseTransport } from "#client/functions/create-sse-transport.function";
import type { AssistantClient } from "#client/types/assistant-client.type";
import type { SocketLike } from "#client/types/socket-like.type";
import { MemoryDecisionStoreDriver } from "#core/drivers/memory-decision-store.driver";
import { MemoryThreadStoreDriver } from "#core/drivers/memory-thread-store.driver";
import { createAssistantServer } from "#server/functions/create-assistant-server.function";
import type { AssistantServer } from "#server/types/assistant-server.type";
import type { AssistantHandshake } from "#server/types/assistant-handshake.type";
import { kit } from "#server/functions/__tests__/assistant-server.fixture";

const { CONFIG, HUMAN, ORIGIN, OTHER, generatedText, serverOf, streamedCall, streamedText } = kit;

/** The token usage of a mock answer. */
const USAGE = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};

/** A runtime over the same stores of record as `built`, answering with `answers` (a restarted process). */
function runtimeWith(built: Awaited<ReturnType<typeof serverOf>>, answers: readonly unknown[]) {
  return kit.runtimeOf(answers, [], { conversations: built.conversations, runs: built.runs })
    .runtime;
}

type Listener = (event: { readonly data?: unknown; readonly code?: number }) => void;

/** The WebSocket constructor of an in-memory pipe to `server`, keeping every socket it opened. */
function pipeTo(server: AssistantServer | (() => AssistantServer), handshake: AssistantHandshake) {
  const target = typeof server === "function" ? server : () => server;
  const opened: Pipe[] = [];
  class Pipe implements SocketLike {
    readonly send = (data: string): void => {
      void this.connection.receive(data);
    };

    readonly close = (code = 1000): void => this.drop(code);

    readonly addEventListener = (type: string, listener: Listener): void => {
      this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
    };

    readyState = 0;

    private readonly listeners = new Map<string, Listener[]>();

    private readonly connection;

    constructor() {
      opened.push(this);
      this.connection = target().accept(
        {
          send: (data) => queueMicrotask(() => this.emit("message", { data })),
          close: (code) => this.drop(code),
        },
        handshake,
      );
      queueMicrotask(() => {
        this.readyState = 1;
        this.emit("open", {});
      });
    }

    /** Closes both ends with `code`. */
    drop(code: number): void {
      if (this.readyState === 3) return;
      this.readyState = 3;
      this.connection.closed();
      queueMicrotask(() => this.emit("close", { code }));
    }

    private emit(type: string, event: { readonly data?: unknown; readonly code?: number }): void {
      for (const listener of this.listeners.get(type) ?? []) listener(event);
    }
  }
  return { WebSocket: Pipe, opened };
}

/** Every chunk the client applies, in order. */
function collect(client: AssistantClient): UIMessageChunk[] {
  const chunks: UIMessageChunk[] = [];
  client.onChunk((chunk) => chunks.push(chunk));
  return chunks;
}

/** Resolves once `test` holds, polling. */
async function until(test: () => boolean, ms = 3000): Promise<void> {
  const start = Date.now();
  while (!test()) {
    if (Date.now() - start > ms) throw new Error("until: timed out");
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 5);
    });
  }
}

const textOf = (chunks: readonly UIMessageChunk[]): string =>
  chunks.flatMap((chunk) => (chunk.type === "text-delta" ? [chunk.delta] : [])).join("");

describe("assistant client to server, in process", () => {
  // The server's clock is the fixture's fixed time, and the client drops a decision whose expiry has passed by its own
  // `Date.now()`: the client's wall clock starts at the same time (and keeps moving), so the tests pass on any day.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: kit.NOW, shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("names a new thread and streams the answer into the client", async () => {
    const { server } = await serverOf([streamedText("Hello from the server")]);
    const pipe = pipeTo(server, { caller: { actor: HUMAN }, origin: ORIGIN });
    const client = createAssistantClient({
      transport: createSocketTransport({
        url: "wss://app.example.com/assistant",
        WebSocket: pipe.WebSocket,
      }),
    });
    const chunks = collect(client);
    client.open(null);
    await until(
      () => client.getSnapshot().threadId !== null && client.getSnapshot().state === "idle",
    );
    expect(client.send({ text: "Hi" }).ok).toBe(true);
    await until(
      () =>
        chunks.some((chunk) => chunk.type === "finish") && client.getSnapshot().state === "idle",
    );
    expect(textOf(chunks)).toBe("Hello from the server");
    client.close();
  });

  it("resumes a socket dropped while a run streams, replaying the rest with no duplicate", async () => {
    const slow = {
      stream: simulateReadableStream({
        chunkDelayInMs: 30,
        chunks: [
          { type: "text-start" as const, id: "t1" },
          ...Array.from("abcdefgh", (delta) => ({ type: "text-delta" as const, id: "t1", delta })),
          { type: "text-end" as const, id: "t1" },
          {
            type: "finish" as const,
            finishReason: { unified: "stop" as const, raw: undefined },
            usage: USAGE,
          },
        ],
      }),
    };
    const unchecked = {
      ...CONFIG,
      server: { ...CONFIG.server, privacy: { ...CONFIG.server.privacy, outputChecks: [] } },
    };
    const { server } = await serverOf([slow], { config: unchecked });
    const pipe = pipeTo(server, { caller: { actor: HUMAN }, origin: ORIGIN });
    const client = createAssistantClient({
      transport: createSocketTransport({
        url: "wss://app.example.com/assistant",
        WebSocket: pipe.WebSocket,
        random: () => 0,
      }),
    });
    const chunks = collect(client);
    client.open(null);
    await until(
      () => client.getSnapshot().state === "idle" && client.getSnapshot().threadId !== null,
    );
    client.send({ text: "Spell it" });
    await until(() => textOf(chunks).length >= 2);
    pipe.opened.at(-1)?.drop(1006);
    await until(() => chunks.some((chunk) => chunk.type === "finish"), 5000);
    expect(pipe.opened.length).toBe(2);
    expect(textOf(chunks)).toBe("abcdefgh");
    expect(chunks.filter((chunk) => chunk.type === "text-start")).toHaveLength(1);
    client.close();
  });

  it("starts the thread over on 4410 after a server restart and reloads its history", async () => {
    const first = await serverOf([streamedText("Before")]);
    let current = first.server;
    const pipe = pipeTo(() => current, { caller: { actor: HUMAN }, origin: ORIGIN });
    const client = createAssistantClient({
      transport: createSocketTransport({
        url: "wss://app.example.com/assistant",
        WebSocket: pipe.WebSocket,
        random: () => 0,
      }),
    });
    const chunks = collect(client);
    const histories: number[] = [];
    let resets = 0;
    client.onHistory((turns) => histories.push(turns.length));
    client.onReset(() => (resets += 1));
    client.open(null);
    await until(
      () => client.getSnapshot().state === "idle" && client.getSnapshot().threadId !== null,
    );
    client.send({ text: "One" });
    await until(() => textOf(chunks) === "Before" && client.getSnapshot().state === "idle");
    // The restart: the same stores of record, a fresh thread log and decision store.
    const restarted = createAssistantServer({
      ...first.options,
      runtime: runtimeWith(first, [streamedText("After")]),
      threads: new MemoryThreadStoreDriver(),
      decisionStore: new MemoryDecisionStoreDriver(),
    });
    current = restarted;
    pipe.opened.at(-1)?.drop(1006);
    await until(
      () => resets === 1 && histories.at(-1) === 2 && client.getSnapshot().state === "idle",
      5000,
    );
    client.send({ text: "Two" });
    await until(() => textOf(chunks).endsWith("After"), 5000);
    client.close();
  });

  it("signs a native client in with a ticket minted per connection", async () => {
    const { server } = await serverOf([streamedText("Ticketed")]);
    const pipe = pipeTo(server, {});
    const holder: { client?: AssistantClient } = {};
    const client = createAssistantClient({
      transport: createSocketTransport({
        url: "wss://app.example.com/assistant",
        WebSocket: pipe.WebSocket,
        ticket: () =>
          server.mintTicket({ actor: HUMAN }, holder.client?.getSnapshot().threadId ?? null),
      }),
    });
    holder.client = client;
    const chunks = collect(client);
    client.open(null);
    await until(
      () => client.getSnapshot().state === "idle" && client.getSnapshot().threadId !== null,
    );
    client.send({ text: "Hi" });
    await until(() => textOf(chunks) === "Ticketed");
    client.close();
  });

  it("shows the parked decision, and an approval from the client resumes the run once", async () => {
    const { server } = await serverOf([streamedCall("call_1")], {}, [
      generatedText("Letter sent."),
    ]);
    const pipe = pipeTo(server, { caller: { actor: HUMAN }, origin: ORIGIN });
    const client = createAssistantClient({
      transport: createSocketTransport({
        url: "wss://app.example.com/assistant",
        WebSocket: pipe.WebSocket,
      }),
    });
    const chunks = collect(client);
    const refusals: string[] = [];
    client.onRefusal((code) => refusals.push(code));
    client.open(null);
    await until(
      () => client.getSnapshot().state === "idle" && client.getSnapshot().threadId !== null,
    );
    client.send({ text: "Send the letter" });
    await until(() => client.getSnapshot().decisions.length === 1);
    expect(client.getSnapshot().state).toBe("waiting_decision");
    expect(client.decide({ token: "apr_1", decision: "approve" })).toBe(true);
    expect(client.decide({ token: "apr_1", decision: "approve" })).toBe(false);
    await until(() => textOf(chunks) === "Letter sent." && client.getSnapshot().state === "idle");
    expect(client.getSnapshot().decisions).toEqual([]);
    expect(refusals).toEqual([]);
    client.close();
  });

  it("carries the same answer over the SSE fallback", async () => {
    const { server } = await serverOf([streamedText("Over SSE")]);
    const fetcher = ((input: RequestInfo | URL, init?: RequestInit) =>
      server.sse(new Request(input, init), {
        caller: { actor: HUMAN },
        origin: ORIGIN,
      })) as typeof fetch;
    const client = createAssistantClient({
      transport: createSseTransport({
        url: "https://app.example.com/assistant/sse",
        fetch: fetcher,
      }),
    });
    const chunks = collect(client);
    client.open(null);
    await until(
      () => client.getSnapshot().state === "idle" && client.getSnapshot().threadId !== null,
    );
    client.send({ text: "Hi" });
    await until(() => textOf(chunks) === "Over SSE");
    client.close();
  });

  it("reloads the history over SSE when a restarted server answers 410", async () => {
    const first = await serverOf([streamedText("Before")]);
    let current = first.server;
    const drops: (() => void)[] = [];
    const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const response = await current.sse(new Request(input, init), {
        caller: { actor: HUMAN },
        origin: ORIGIN,
      });
      if (response.body === null || (init?.method ?? "GET") !== "GET") return response;
      const reader = response.body.getReader();
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          drops.push(() => controller.close());
          void (async () => {
            for (let next = await reader.read(); !next.done; next = await reader.read())
              controller.enqueue(next.value);
          })().catch(() => undefined);
        },
      });
      return new Response(body, { status: response.status, headers: response.headers });
    }) as typeof fetch;
    const client = createAssistantClient({
      transport: createSseTransport({
        url: "https://app.example.com/assistant/sse",
        fetch: fetcher,
        random: () => 0,
      }),
    });
    const chunks = collect(client);
    let resets = 0;
    client.onReset(() => (resets += 1));
    client.open(null);
    await until(
      () => client.getSnapshot().state === "idle" && client.getSnapshot().threadId !== null,
    );
    client.send({ text: "One" });
    await until(() => textOf(chunks) === "Before" && client.getSnapshot().state === "idle");
    current = createAssistantServer({
      ...first.options,
      runtime: runtimeWith(first, [streamedText("After")]),
      threads: new MemoryThreadStoreDriver(),
      decisionStore: new MemoryDecisionStoreDriver(),
    });
    for (const drop of drops.splice(0)) drop();
    await until(() => resets === 1 && client.getSnapshot().state === "idle", 5000);
    client.send({ text: "Two" });
    await until(() => textOf(chunks).endsWith("After"), 5000);
    client.close();
  });

  it("closes an SSE client for good on someone else's thread", async () => {
    const { server, conversations } = await serverOf([]);
    const theirs = await conversations.open({ agent: "kit_assistant", principalId: OTHER.id });
    const fetcher = ((input: RequestInfo | URL, init?: RequestInit) =>
      server.sse(new Request(input, init), {
        caller: { actor: HUMAN },
        origin: ORIGIN,
      })) as typeof fetch;
    const client = createAssistantClient({
      transport: createSseTransport({
        url: "https://app.example.com/assistant/sse",
        fetch: fetcher,
      }),
    });
    client.open(theirs.id);
    await until(() => client.getSnapshot().state === "closed");
    expect(client.getSnapshot().refusal).toBe("thread_not_found");
    client.close();
  });

  it("treats a closing refusal sent as data on SSE like the socket's close code", async () => {
    const gets: string[] = [];
    const encoder = new TextEncoder();
    const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") return new Response(null, { status: 202 });
      gets.push(String(input));
      const frames =
        gets.length === 1
          ? [
              '{"type":"ready","threadId":"cnv_1","streamId":"str_1"}',
              '{"type":"refused","code":"replay_gone"}',
            ]
          : gets.length === 2
            ? [
                '{"type":"ready","threadId":"cnv_1","streamId":"str_2"}',
                '{"type":"refused","code":"disabled"}',
              ]
            : [];
      return new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            for (const frame of frames) controller.enqueue(encoder.encode(`data: ${frame}\n\n`));
            if (frames.length > 0) controller.close();
          },
        }),
        { status: 200 },
      );
    }) as typeof fetch;
    const client = createAssistantClient({
      transport: createSseTransport({
        url: "https://app.example.com/sse",
        fetch: fetcher,
        after: 7,
      }),
    });
    let resets = 0;
    client.onReset(() => (resets += 1));
    client.open("cnv_1");
    await until(() => client.getSnapshot().state === "closed");
    expect(resets).toBe(1);
    expect(gets[0]).toContain("after=7");
    expect(gets[1]).toContain("after=0");
    expect(client.getSnapshot().refusal).toBe("disabled");
    client.close();
  });
});
