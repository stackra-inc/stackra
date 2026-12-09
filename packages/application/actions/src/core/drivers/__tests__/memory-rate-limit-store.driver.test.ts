/**
 * Stackra file contract:
 * Purpose: unit tests of `MemoryRateLimitStoreDriver`: a new bucket starts full, empties after `capacity` takes,
 *          answers how long until the next token, refills with time up to its capacity, keeps keys apart, and stays
 *          bounded: a bucket that has refilled is dropped at the next sweep, and a flood of keys never passes the cap
 *          (STA-3979 F11).
 * Boundary: test only; time is passed per take.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0217 (decision 2).
 */
import { describe, expect, it } from "@stackra/testing";

import { RateLimitStore } from "#contracts/index";
import { MEMORY_RATE_LIMIT_MAX_BUCKETS } from "#core/constants/memory-rate-limit-max-buckets.constant";
import { MEMORY_RATE_LIMIT_SWEEP_EVERY } from "#core/constants/memory-rate-limit-sweep-every.constant";
import { MemoryRateLimitStoreDriver } from "#core/drivers/memory-rate-limit-store.driver";

const bucket = { capacity: 2, tokensPerSecond: 1 };
const at = (seconds: number) => new Date(seconds * 1000);

describe("MemoryRateLimitStoreDriver", () => {
  it("is a RateLimitStore", () => {
    expect(new MemoryRateLimitStoreDriver()).toBeInstanceOf(RateLimitStore);
  });

  it("allows capacity takes, then refuses with the wait", async () => {
    const store = new MemoryRateLimitStoreDriver();
    expect(await store.take("k", bucket, at(0))).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterMs: 0,
    });
    expect(await store.take("k", bucket, at(0))).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterMs: 0,
    });
    expect(await store.take("k", bucket, at(0))).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterMs: 1000,
    });
  });

  it("refills with time, never above capacity", async () => {
    const store = new MemoryRateLimitStoreDriver();
    await store.take("k", bucket, at(0));
    await store.take("k", bucket, at(0));
    expect((await store.take("k", bucket, at(1))).allowed).toBe(true);
    expect((await store.take("k", bucket, at(100))).remaining).toBe(1);
  });

  it("keeps keys apart", async () => {
    const store = new MemoryRateLimitStoreDriver();
    const single = { capacity: 1, tokensPerSecond: 1 };
    await store.take("a", single, at(0));
    expect((await store.take("a", single, at(0))).allowed).toBe(false);
    expect((await store.take("b", single, at(0))).allowed).toBe(true);
  });

  it("drops buckets that have refilled to capacity at the sweep, and keeps the ones still empty", async () => {
    const store = new MemoryRateLimitStoreDriver();
    const single = { capacity: 1, tokensPerSecond: 1 };
    // 40 keys each take their one token at t=0: every one is empty until t=1.
    for (let key = 0; key < 40; key += 1) await store.take(`gone:${key}`, single, at(0));
    expect(store.size).toBe(40);
    // One key stays empty past the later sweep: it keeps taking at t=100 and is empty again at t=100.
    // Run the takes up to the sweep point at t=100, when the 40 earlier buckets are long full again.
    for (let take = 0; take < MEMORY_RATE_LIMIT_SWEEP_EVERY; take += 1)
      await store.take("busy", single, at(100));
    expect(store.size).toBeLessThanOrEqual(2);
    // A dropped bucket behaves as a new one: its key has a whole token again.
    expect((await store.take("gone:0", single, at(100))).allowed).toBe(true);
  });

  it("never holds a bucket that never refills out of order, and never grows past the cap", async () => {
    const store = new MemoryRateLimitStoreDriver();
    const none = { capacity: 1, tokensPerSecond: 0 };
    // A zero rate never refills, so the sweep cannot drop it; only the cap bounds the map.
    for (let key = 0; key < MEMORY_RATE_LIMIT_MAX_BUCKETS + 25; key += 1)
      await store.take(`flood:${key}`, none, at(0));
    expect(store.size).toBe(MEMORY_RATE_LIMIT_MAX_BUCKETS);
    // The oldest keys went first: the newest key is still empty, the oldest has a fresh bucket.
    expect(
      (await store.take(`flood:${MEMORY_RATE_LIMIT_MAX_BUCKETS + 24}`, none, at(0))).allowed,
    ).toBe(false);
    expect((await store.take("flood:0", none, at(0))).allowed).toBe(true);
  });
});
