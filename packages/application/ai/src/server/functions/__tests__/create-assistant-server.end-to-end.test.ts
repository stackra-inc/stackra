/**
 * Stackra file contract:
 * Purpose: end-to-end tests between phase 1's client (`createAssistantClient` over `createSocketTransport` and
 *          `createSseTransport`) and the assistant server, in process: a new thread is named and answered; a dropped
 *          socket resumes after its last `seq` with no duplicate chunk; a native client signs in with a minted ticket
 *          per connection; the SSE fallback carries the same answer.
 * Boundary: test only. The sockets are an in-memory pipe from the client's `SocketLike` to `AssistantServer.accept`;
 *           SSE goes through a `fetch` that calls `AssistantServer.sse`. The model is AI SDK's mock; no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 11 to 15, 28 and 39).
 */
import { describe, expect, it } from "@stackra/testing";
import type { UIMessageChunk } from "ai";

import { createAssistantClient } from "#client/functions/create-assistant-client.function";
import { createSocketTransport } from "#client/functions/create-socket-transport.function";
import { createSseTransport } from "#client/functions/create-sse-transport.function";
import type { AssistantClient } from "#client/types/assistant-client.type";
import type { SocketLike } from "#client/types/socket-like.type";
import type { AssistantServer } from "#server/types/assistant-server.type";
import type { AssistantHandshake } from "#server/types/assistant-handshake.type";
import { kit } from "#server/functions/__tests__/assistant-server.fixture";

const { HUMAN, ORIGIN, generatedText, serverOf, streamedCall, streamedText } = kit;

type Listener = (event: { readonly data?: unknown; readonly code?: number }) => void;

/** The WebSocket constructor of an in-memory pipe to `server`, keeping every socket it opened. */
function pipeTo(server: AssistantServer, handshake: AssistantHandshake) {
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
      this.connection = server.accept(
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

  it("resumes a dropped socket after its last seq with no duplicate", async () => {
    const { server } = await serverOf([
      streamedText("First answer"),
      streamedText("Second answer"),
    ]);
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
    client.send({ text: "One" });
    await until(() => textOf(chunks) === "First answer" && client.getSnapshot().state === "idle");
    pipe.opened.at(-1)?.drop(1006);
    await until(() => pipe.opened.length === 2 && client.getSnapshot().state === "idle", 5000);
    client.send({ text: "Two" });
    await until(() => chunks.filter((chunk) => chunk.type === "finish").length === 2, 5000);
    expect(textOf(chunks)).toBe("First answerSecond answer");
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
});
