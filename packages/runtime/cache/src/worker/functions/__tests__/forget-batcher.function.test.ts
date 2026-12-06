/**
 * Stackra file contract:
 * Purpose: unit tests of `forgetBatcher`: the calls of one turn go to each shard as requests of at most the limit,
 *          a key asked twice in one turn is sent once, calls of a later turn open a new batch, and a failed request
 *          rejects exactly the calls of its own chunk while the other chunks still resolve.
 * Boundary: test only; `send` is a recording stand-in, so no object is reached.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decisions 4 and 5); ADR 0150 (decision 1).
 */
import { describe, expect, it } from "@stackra/testing";

import { forgetBatcher } from "#worker/functions/forget-batcher.function";

describe(forgetBatcher, () => {
  it("sends the calls of one turn per shard, in chunks of at most the limit, each key once", async () => {
    const sent: [number, readonly string[]][] = [];
    const forget = forgetBatcher(async (shard, keys) => {
      sent.push([shard, keys]);
    }, 2);
    await Promise.all([
      forget(0, "a"),
      forget(1, "x"),
      forget(0, "b"),
      forget(0, "c"),
      forget(1, "x"),
    ]);
    expect(sent).toEqual([
      [0, ["a", "b"]],
      [0, ["c"]],
      [1, ["x"]],
    ]);
    await forget(0, "d");
    expect(sent.at(-1)).toEqual([0, ["d"]]);
  });

  it("rejects only the calls whose chunk failed", async () => {
    const forget = forgetBatcher(async (shard) => {
      if (shard === 1) throw new Error("shard 1 unreachable");
    }, 128);
    const [kept, lost] = await Promise.allSettled([forget(0, "a"), forget(1, "b")]);
    expect(kept?.status).toBe("fulfilled");
    expect(lost).toMatchObject({ status: "rejected", reason: new Error("shard 1 unreachable") });
  });

  it("rejects the calls of a chunk whose send throws synchronously", async () => {
    const forget = forgetBatcher(() => {
      throw new TypeError("no stub");
    }, 128);
    await expect(forget(0, "a")).rejects.toThrow("no stub");
  });
});
