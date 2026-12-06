/**
 * Stackra file contract:
 * Purpose: unit tests of `shardOf`: the shard of a key is stable (pinned values over UTF-8 bytes, so a release never moves held keys),
 *          always inside the shard count, spread over the shards, and a bad shard count is refused.
 * Boundary: test only; pure function.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decisions 4 and 5).
 */
import { describe, expect, it } from "@stackra/testing";

import { shardOf } from "#worker/functions/shard-of.function";

describe(shardOf, () => {
  it("is the FNV-1a 32-bit hash modulo the count, pinned so released keys never move", () => {
    // FNV-1a("") is the offset basis 2166136261; FNV-1a("a") is 0xe40c292c (3826002220).
    expect(shardOf("", 1_000_000_007)).toBe(2_166_136_261 % 1_000_000_007);
    expect(shardOf("a", 1_000_000_007)).toBe(3_826_002_220 % 1_000_000_007);
    // over UTF-8 bytes, so a key outside ASCII hashes the same on every runtime
    expect(shardOf("é", 1_000_000_007)).toBe(513_665_217);
    expect(shardOf("مفتاح", 1_000_000_007)).toBe(3_959_740_261 % 1_000_000_007);
    expect(shardOf("scheduler.cron:report", 16)).toBe(shardOf("scheduler.cron:report", 16));
  });

  it("stays inside the shard count and puts everything in shard 0 with one shard", () => {
    for (let index = 0; index < 200; index += 1) {
      const shard = shardOf(`key-${index}`, 7);
      expect(shard).toBeGreaterThanOrEqual(0);
      expect(shard).toBeLessThan(7);
      expect(shardOf(`key-${index}`, 1)).toBe(0);
    }
  });

  it("spreads keys over every shard", () => {
    const used = new Set(
      Array.from({ length: 400 }, (_, index) => shardOf(`StockLevel:${index}`, 16)),
    );
    expect(used.size).toBe(16);
  });

  it("refuses a shard count that is not a whole number of at least one", () => {
    expect(() => shardOf("k", 0)).toThrow(RangeError);
    expect(() => shardOf("k", 1.5)).toThrow(RangeError);
  });
});
