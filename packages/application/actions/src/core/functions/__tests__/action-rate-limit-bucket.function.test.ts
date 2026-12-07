/**
 * Stackra file contract:
 * Purpose: unit tests of `actionRateLimitBucket` (STA-3604): the per-minute shorthand and the window form at sixty
 *          seconds are the same bucket; a long window holds `max` and refills over the window; and the memory store's
 *          `retryAfterMs` for an emptied hourly bucket is the time to the next token, not a minute.
 * Boundary: test only; the store is the package's memory driver with time passed in.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0217 (decision 2); STA-3604; STA-1477 (`retryAfterMs`).
 */
import { describe, expect, it } from "@stackra/testing";

import { MemoryRateLimitStoreDriver } from "#core/drivers/memory-rate-limit-store.driver";
import { actionRateLimitBucket } from "#core/functions/action-rate-limit-bucket.function";

const NOW = new Date("2026-12-08T10:00:00.000Z");

/** Whether each of four calls at `NOW` gets a token from `bucket` in `store`. */
async function answers(
  store: MemoryRateLimitStoreDriver,
  bucket: ReturnType<typeof actionRateLimitBucket>,
): Promise<boolean[]> {
  const allowed: boolean[] = [];
  for (let call = 0; call < 4; call += 1)
    allowed.push((await store.take("k", bucket, NOW)).allowed);
  return allowed;
}

describe(actionRateLimitBucket, () => {
  it("gives the shorthand and { max, windowSeconds: 60 } the same bucket", () => {
    expect(actionRateLimitBucket({ perMinute: 20 })).toEqual({
      capacity: 20,
      tokensPerSecond: 20 / 60,
    });
    expect(actionRateLimitBucket({ max: 20, windowSeconds: 60 })).toEqual(
      actionRateLimitBucket({ perMinute: 20 }),
    );
    expect(actionRateLimitBucket({ max: 20, windowSeconds: 60, by: "tenant" })).toEqual(
      actionRateLimitBucket({ perMinute: 20, by: "tenant" }),
    );
  });

  it("holds max and refills it over a long window", () => {
    expect(actionRateLimitBucket({ max: 5, windowSeconds: 3600 })).toEqual({
      capacity: 5,
      tokensPerSecond: 5 / 3600,
    });
  });

  it("makes the store's back-off right for an hourly window", async () => {
    const store = new MemoryRateLimitStoreDriver();
    const bucket = actionRateLimitBucket({ max: 5, windowSeconds: 3600 });
    for (let call = 0; call < 5; call += 1)
      expect((await store.take("hourly", bucket, NOW)).allowed).toBe(true);
    const refused = await store.take("hourly", bucket, NOW);
    // About 3600 / 5 seconds: twelve minutes, not the minute a per-minute bucket would wait (floating point may add 1).
    expect(refused).toMatchObject({ allowed: false, remaining: 0 });
    expect(refused.retryAfterMs).toBeGreaterThanOrEqual(720_000);
    expect(refused.retryAfterMs).toBeLessThanOrEqual(720_001);
    // Just past twelve minutes one token is back, and only one.
    const later = new Date(NOW.getTime() + 721_000);
    expect((await store.take("hourly", bucket, later)).allowed).toBe(true);
    expect((await store.take("hourly", bucket, later)).allowed).toBe(false);
  });

  it("makes the shorthand and its window twin refuse at the same call", async () => {
    const shorthand = new MemoryRateLimitStoreDriver();
    const windowed = new MemoryRateLimitStoreDriver();
    const left = await answers(shorthand, actionRateLimitBucket({ perMinute: 3 }));
    const right = await answers(windowed, actionRateLimitBucket({ max: 3, windowSeconds: 60 }));
    expect(left).toEqual([true, true, true, false]);
    expect(right).toEqual(left);
  });
});
