/**
 * Stackra file contract:
 * Purpose: unit tests of `createDurableObjectThreadStore` (STA-3323): appends are numbered per thread and survive a
 *          new driver over the same storage (an object restart); a resume replays only what is newer, in order; a
 *          resume from before the window or ahead of the head is gone; `forget` drops the thread; and the assistant
 *          server over this store resumes a dropped socket after its last `seq` with no duplicate.
 * Boundary: test only; the storage is a sorted in-memory map with the Durable Object storage's shape.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 11, 12 and 14).
 */
import { describe, expect, it } from "@stackra/testing";

import type { ThreadEntry } from "#contracts/types/thread-entry.type";
import { createDurableObjectThreadStore } from "#edge/functions/create-durable-object-thread-store.function";
import type { ThreadStorage } from "#edge/types/thread-storage.type";
import { kit } from "#server/functions/__tests__/assistant-server.fixture";

const { cookieSocket, serverOf, streamedText } = kit;

/** An in-memory storage with the Durable Object storage's shape. */
function storageOf(): ThreadStorage & { readonly data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    data,
    get: async <T>(key: string) => data.get(key) as T | undefined,
    put: async <T>(entries: Record<string, T>) => {
      for (const [key, value] of Object.entries(entries)) data.set(key, structuredClone(value));
    },
    delete: async (keys: string[]) => keys.filter((key) => data.delete(key)).length,
    list: async <T>(options: { readonly prefix: string; readonly start?: string }) =>
      new Map(
        [...data.entries()]
          .filter(
            ([key]) =>
              key.startsWith(options.prefix) &&
              (options.start === undefined || key >= options.start),
          )
          .toSorted(([a], [b]) => (a < b ? -1 : 1)) as [string, T][],
      ),
  };
}

const state = (runId: string): ThreadEntry => ({
  type: "state",
  state: { runId, status: "running", decisions: [] },
});

describe(createDurableObjectThreadStore, () => {
  it("numbers each thread's messages and keeps them across a restart of the object", async () => {
    const storage = storageOf();
    const first = createDurableObjectThreadStore(storage);
    expect((await first.append("cnv_a", state("r1"))).seq).toBe(1);
    expect((await first.append("cnv_b", state("r2"))).seq).toBe(1);
    const restarted = createDurableObjectThreadStore(storage);
    expect((await restarted.append("cnv_a", state("r3"))).seq).toBe(2);
    expect((await restarted.after("cnv_a", 0))?.map((m) => m.seq)).toEqual([1, 2]);
    expect((await restarted.after("cnv_a", 1))?.map((m) => m.seq)).toEqual([2]);
    expect(await restarted.after("cnv_a", 2)).toEqual([]);
  });

  it("says a seq before the window, or ahead of the head, is gone; and forgets a thread", async () => {
    const storage = storageOf();
    const store = createDurableObjectThreadStore(storage, 2);
    for (let seq = 1; seq <= 12; seq += 1) await store.append("cnv_a", state(`r${seq}`));
    expect((await store.after("cnv_a", 10))?.map((m) => m.seq)).toEqual([11, 12]);
    expect(await store.after("cnv_a", 9)).toBeUndefined();
    expect(await store.after("cnv_a", 13)).toBeUndefined();
    expect([...storage.data.keys()].filter((key) => key.startsWith("f:cnv_a:"))).toHaveLength(2);
    await store.forget("cnv_a");
    expect(storage.data.size).toBe(0);
    expect(() => createDurableObjectThreadStore(storage, 0)).toThrow(RangeError);
  });

  it("serves the assistant: a dropped socket resumes after its last seq with no duplicate", async () => {
    const threads = createDurableObjectThreadStore(storageOf());
    const { server } = await serverOf([streamedText("One"), streamedText("Two")], { threads });
    const first = cookieSocket(server);
    await first.send({ type: "hello", threadId: null });
    await first.send({ type: "send", clientId: "c1", text: "A", attachments: [], mode: "ask" });
    await first.socket.waitFor((frame) => frame.type === "state");
    const threadId = first.socket.of("ready")[0]?.threadId ?? "";
    const last = Math.max(...first.socket.frames.map((frame) => ("seq" in frame ? frame.seq : 0)));
    first.connection.closed();
    const second = cookieSocket(server);
    await second.send({ type: "hello", threadId, after: last });
    await second.send({ type: "send", clientId: "c2", text: "B", attachments: [], mode: "ask" });
    await second.socket.waitFor((frame) => frame.type === "state");
    const seqs = second.socket.frames.flatMap((frame) => ("seq" in frame ? [frame.seq] : []));
    expect(seqs[0]).toBe(last + 1);
    expect(seqs).toEqual(seqs.map((_, index) => last + 1 + index));
  });
});
