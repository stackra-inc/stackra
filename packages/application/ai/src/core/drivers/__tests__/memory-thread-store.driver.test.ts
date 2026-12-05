/**
 * Stackra file contract:
 * Purpose: unit tests of `MemoryThreadStoreDriver`: appends are numbered from 1 per thread, `after` replays in order,
 *          an `after` older than the window or ahead of the head is gone, and `forget` drops the thread.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 11 and 12).
 */
import { describe, expect, it } from "@stackra/testing";

import type { ThreadEntry } from "#contracts/types/thread-entry.type";
import { MemoryThreadStoreDriver } from "#core/drivers/memory-thread-store.driver";

const state = (runId: string): ThreadEntry => ({
  type: "state",
  state: { runId, status: "running", decisions: [] },
});

/** A store that keeps two messages per thread. */
class SmallThreadStore extends MemoryThreadStoreDriver {
  protected override readonly window = 2;
}

describe(MemoryThreadStoreDriver, () => {
  it("numbers each thread's messages from 1 and replays after a seq", async () => {
    const store = new MemoryThreadStoreDriver();
    expect((await store.append("cnv_a", state("r1"))).seq).toBe(1);
    expect((await store.append("cnv_a", state("r2"))).seq).toBe(2);
    expect((await store.append("cnv_b", state("r3"))).seq).toBe(1);
    expect((await store.after("cnv_a", 1))?.map((m) => m.seq)).toEqual([2]);
    expect(await store.after("cnv_a", 2)).toEqual([]);
    expect(await store.head("cnv_a")).toBe(2);
    expect(await store.after("cnv_new", 0)).toEqual([]);
  });

  it("says a seq older than the window, or ahead of the head, is gone", async () => {
    const store = new SmallThreadStore();
    for (const run of ["r1", "r2", "r3"]) await store.append("cnv_a", state(run));
    expect(await store.after("cnv_a", 0)).toBeUndefined();
    expect((await store.after("cnv_a", 1))?.map((m) => m.seq)).toEqual([2, 3]);
    expect(await store.after("cnv_a", 9)).toBeUndefined();
  });

  it("forgets a thread", async () => {
    const store = new MemoryThreadStoreDriver();
    await store.append("cnv_a", state("r1"));
    await store.forget("cnv_a");
    expect(await store.head("cnv_a")).toBe(0);
  });
});
