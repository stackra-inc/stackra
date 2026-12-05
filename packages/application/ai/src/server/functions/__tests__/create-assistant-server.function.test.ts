/**
 * Stackra file contract:
 * Purpose: unit tests of `createAssistantServer` (STA-3318): a new thread is named by `ready`; a `send` streams the
 *          run's chunks with one `seq` per thread across runs and ends with a `state`; a resume replays only what is
 *          newer, `history` rebuilds the turns, an `after` older than the window closes with 4410; sign-in needs a
 *          cookie from an allowed origin or a single-use ticket; someone else's thread is 4404, a disabled assistant
 *          4423; busy, mode, repeated sends, rate limits, oversized and malformed frames are refused or dropped;
 *          `stop` aborts; `ping` answers `pong`; the SSE stream and its writes carry the same envelope.
 * Boundary: test only; the model is AI SDK's mock, the stores are the memory drivers, the sockets are in memory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 11, 12, 13 and 28, amendment of 2026-12-05).
 */
import { describe, expect, it } from "@stackra/testing";
import { simulateReadableStream } from "ai";

import { MemoryThreadStoreDriver } from "#core/drivers/memory-thread-store.driver";
import { kit } from "#server/functions/__tests__/assistant-server.fixture";

const { CONFIG, cookieSocket, FakeSocket, HUMAN, ORIGIN, OTHER, serverOf, streamedText } = kit;

const hello = { type: "hello", threadId: null } as const;
const send = (clientId: string, text = "Hi") => ({
  type: "send",
  clientId,
  text,
  attachments: [],
  mode: "ask",
});
const isState = (frame: { type: string }) => frame.type === "state";

/** A thread store that keeps two messages per thread. */
class SmallThreadStore extends MemoryThreadStoreDriver {
  protected override readonly window = 2;
}

describe("createAssistantServer", () => {
  it("names a new thread, streams a run with seq from 1 and ends it with a state", async () => {
    const { server, conversations } = await serverOf([streamedText("Hello there")]);
    const { socket, send: write } = cookieSocket(server);
    await write(hello);
    const ready = socket.of("ready")[0];
    expect(ready?.threadId).toMatch(/.+/);
    expect(await conversations.get(ready?.threadId ?? "")).toBeDefined();
    expect(socket.of("history")[0]).toMatchObject({ upTo: 0, turns: [] });
    await write(send("c1"));
    await socket.waitFor(isState);
    const sequenced = socket.frames.filter((frame) => "seq" in frame);
    expect(sequenced.map((frame) => (frame as { seq: number }).seq)).toEqual(
      sequenced.map((_, index) => index + 1),
    );
    const deltas = socket
      .of("chunk")
      .flatMap((frame) => (frame.chunk.type === "text-delta" ? [frame.chunk.delta] : []));
    expect(deltas.join("")).toBe("Hello there");
    expect(socket.of("state")[0]?.state).toMatchObject({ status: "completed", decisions: [] });
  });

  it("keeps one seq across runs, replays after a seq and rebuilds the history", async () => {
    const { server } = await serverOf([streamedText("One"), streamedText("Two")]);
    const first = cookieSocket(server);
    await first.send(hello);
    const threadId = first.socket.of("ready")[0]?.threadId ?? "";
    await first.send(send("c1", "First"));
    await first.socket.waitFor(isState);
    const firstHead = Math.max(...first.socket.frames.map((f) => ("seq" in f ? f.seq : 0)));
    await first.send(send("c2", "Second"));
    await first.socket.waitFor((f) => f.type === "state" && f.seq > firstHead);
    const seqs = first.socket.frames.flatMap((f) => ("seq" in f ? [f.seq] : []));
    expect(seqs).toEqual(seqs.map((_, index) => index + 1));
    const resumed = cookieSocket(server);
    await resumed.send({ type: "hello", threadId, after: firstHead });
    expect(resumed.socket.of("history")).toEqual([]);
    expect(resumed.socket.frames.flatMap((f) => ("seq" in f ? [f.seq] : []))[0]).toBe(
      firstHead + 1,
    );
    const reloaded = cookieSocket(server);
    await reloaded.send({ type: "hello", threadId, history: true });
    const history = reloaded.socket.of("history")[0];
    expect(history?.upTo).toBe(seqs.length);
    expect(history?.turns.map((turn) => [turn.role, turn.text])).toEqual([
      ["user", "First"],
      ["assistant", "One"],
      ["user", "Second"],
      ["assistant", "Two"],
    ]);
  });

  it("closes with 4410 when the seq is older than what the thread keeps", async () => {
    const { server } = await serverOf([streamedText("One")], {
      threads: new SmallThreadStore(),
    });
    const { socket, send: write } = cookieSocket(server);
    await write(hello);
    await write(send("c1"));
    await socket.waitFor(isState);
    const threadId = socket.of("ready")[0]?.threadId ?? "";
    const late = cookieSocket(server);
    await late.send({ type: "hello", threadId, after: 1 });
    expect(late.socket.of("refused")[0]?.code).toBe("replay_gone");
    expect(late.socket.closedWith).toBe(4410);
  });

  it("signs in only with a cookie from an allowed origin or a single-use ticket", async () => {
    const { server } = await serverOf([]);
    const anonymous = new FakeSocket();
    await server.accept(anonymous, {}).receive(JSON.stringify(hello));
    expect(anonymous.closedWith).toBe(4401);
    const noOrigin = new FakeSocket();
    await server.accept(noOrigin, { caller: { actor: HUMAN } }).receive(JSON.stringify(hello));
    expect(noOrigin.closedWith).toBe(4401);
    const foreign = new FakeSocket();
    await server
      .accept(foreign, { caller: { actor: HUMAN }, origin: "https://evil.example" })
      .receive(JSON.stringify(hello));
    expect(foreign.closedWith).toBe(4403);
    const ticket = await server.mintTicket({ actor: HUMAN }, null);
    const native = new FakeSocket();
    await server.accept(native, {}).receive(JSON.stringify({ ...hello, ticket }));
    expect(native.of("ready")).toHaveLength(1);
    const replayed = new FakeSocket();
    await server.accept(replayed, {}).receive(JSON.stringify({ ...hello, ticket }));
    expect(replayed.closedWith).toBe(4401);
    const early = new FakeSocket();
    await server.accept(early, {}).receive(JSON.stringify({ type: "ping" }));
    expect(early.closedWith).toBe(4401);
  });

  it("answers someone else's thread as missing, and a disabled assistant with 4423", async () => {
    const { server, conversations } = await serverOf([]);
    const theirs = await conversations.open({ agent: "kit_assistant", principalId: OTHER.id });
    const { socket, send: write } = cookieSocket(server);
    await write({ type: "hello", threadId: theirs.id });
    expect(socket.closedWith).toBe(4404);
    const off = await serverOf([], { config: { ...CONFIG, enabled: false } });
    const offSocket = cookieSocket(off.server);
    await offSocket.send(hello);
    expect(offSocket.socket.closedWith).toBe(4423);
  });

  it("refuses busy, unoffered, repeated, rate-limited, oversized and malformed writes", async () => {
    const limited = {
      ...CONFIG,
      server: {
        ...CONFIG.server,
        limits: { ...CONFIG.server.limits, rate: { perPersonPerMinute: 3, perTenantPerHour: 0 } },
      },
    };
    // Opening the thread takes the first token, so the third write is the one refused.
    const { server } = await serverOf([streamedText("A"), streamedText("B")], { config: limited });
    const { socket, send: write } = cookieSocket(server);
    await write(hello);
    await write({ ...send("c1"), mode: "build" });
    expect(socket.of("refused").at(-1)).toEqual({
      type: "refused",
      code: "mode_not_offered",
      ref: "c1",
    });
    await write(send("c2"));
    await write(send("c3"));
    expect(socket.of("refused").at(-1)).toMatchObject({ code: "rate_limited", ref: "c3" });
    await socket.waitFor(isState);
    await write("{not json");
    expect(socket.of("refused").at(-1)?.code).toBe("invalid_message");
    await write({
      type: "send",
      clientId: "c4",
      text: "x".repeat(200_000),
      attachments: [],
      mode: "ask",
    });
    expect(socket.of("refused").at(-1)?.code).toBe("invalid_message");
    await write({ type: "unknown" });
    expect(socket.of("refused").at(-1)?.code).toBe("invalid_message");
  });

  it("refuses a second send while a run streams and drops a repeated clientId", async () => {
    const { server } = await serverOf([streamedText("A"), streamedText("B")]);
    const { socket, send: write } = cookieSocket(server);
    await write(hello);
    await write(send("c1"));
    await write(send("c2"));
    expect(socket.of("refused").at(-1)).toMatchObject({ code: "busy", ref: "c2" });
    await socket.waitFor(isState);
    await write(send("c1"));
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 30);
    });
    expect(socket.of("state")).toHaveLength(1);
    await write({ type: "ping" });
    expect(socket.frames.at(-1)).toEqual({ type: "pong" });
  });

  it("stops a running answer", async () => {
    const endless = {
      stream: simulateReadableStream({
        chunkDelayInMs: 40,
        chunks: [
          { type: "text-start" as const, id: "t1" },
          ...Array.from({ length: 50 }, () => ({
            type: "text-delta" as const,
            id: "t1",
            delta: "a",
          })),
        ],
      }),
    };
    const { server } = await serverOf([endless]);
    const { socket, send: write } = cookieSocket(server);
    await write(hello);
    await write(send("c1"));
    // Text is held for the output checks, so the run is known to stream once its text part starts.
    await socket.waitFor((frame) => frame.type === "chunk" && frame.chunk.type === "text-start");
    await write({ type: "stop" });
    await socket.waitFor(isState);
    expect(socket.of("state")[0]?.state.status).toBe("failed");
  });

  it("serves the SSE fallback: the stream with its ready, and writes by stream id", async () => {
    const { server } = await serverOf([streamedText("Over SSE")]);
    const ticket = await server.mintTicket({ actor: HUMAN }, null);
    const response = await server.sse(
      new Request("https://app.example.com/assistant/sse?threadId=&after=0", {
        headers: { "x-assistant-ticket": ticket },
      }),
      {},
    );
    expect(response.status).toBe(200);
    const reader = (response.body as ReadableStream<Uint8Array>).getReader();
    const decoder = new TextDecoder();
    let text = "";
    const readUntil = async (needle: string) => {
      while (!text.includes(needle)) text += decoder.decode((await reader.read()).value);
    };
    await readUntil("\n\n");
    const ready = JSON.parse(text.split("\n\n")[0]?.slice(6) ?? "{}") as {
      threadId: string;
      streamId: string;
    };
    expect(ready.streamId).toMatch(/^str_/);
    const post = (body: object, streamId = ready.streamId) =>
      server.sse(
        new Request("https://app.example.com/assistant/sse", {
          method: "POST",
          headers: { "x-assistant-stream": streamId },
          body: JSON.stringify(body),
        }),
        {},
      );
    expect((await post({ type: "hello", threadId: ready.threadId, history: true })).status).toBe(
      202,
    );
    expect((await post(send("s1"))).status).toBe(202);
    await readUntil('"type":"state"');
    expect(text).toContain('"delta":"Over SSE"');
    expect((await post(send("s2"), "str_unknown")).status).toBe(403);
    const unauthenticated = await server.sse(
      new Request("https://app.example.com/assistant/sse"),
      {},
    );
    expect(unauthenticated.status).toBe(401);
    await reader.cancel();
  });

  it("checks the origin of a cookie on the SSE stream", async () => {
    const { server } = await serverOf([]);
    const request = new Request("https://app.example.com/assistant/sse?threadId=");
    expect((await server.sse(request, { caller: { actor: HUMAN } })).status).toBe(401);
    const ok = await server.sse(request, { caller: { actor: HUMAN }, origin: ORIGIN });
    expect(ok.status).toBe(200);
    await ok.body?.cancel();
  });
});
