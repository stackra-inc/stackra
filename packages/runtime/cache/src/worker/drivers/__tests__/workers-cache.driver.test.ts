/**
 * Stackra file contract:
 * Purpose: unit tests of `WorkersCacheDriver`: it is the `Cache` port, it finds its KV namespace by the configured
 *          binding name and refuses to start without one, it writes with an `expirationTtl` of at least KV's 60
 *          seconds while a shorter lifetime still ends on the clock, `forget` follows every `list` page, dropping
 *          only the covered keys, and `forgetTag` drops the tagged entries with their marker keys; `add` rejects; a
 *          binding that is not a whole KV namespace is refused at boot; a key past KV's 512 bytes is refused with a
 *          `RangeError` before KV is called; and it passes the shared `runCacheConformance` suite with `cache.add`
 *          skipped (the reason is in the driver's file contract), as ADR 0542's conformance plan asks.
 * Boundary: test only; the binding lookup (`cloudflare:workers`) is mocked with an in-memory KV namespace.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0297 (decision 3);
 *                     ADR 0150 (decisions 1, 2 and 4); ADR 0542 (conformance plan).
 */
import { buildConfig } from "@stackra/config";
import { Clock, Duration } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { CacheConfig } from "#config/cache.config";
import { Cache } from "#contracts/ports/cache.port";
import { CacheKey } from "#core/constants/cache-key.constant";
import { LocalCacheLockDriver } from "#core/drivers/local-cache-lock.driver";
import { NoneCacheMetricsDriver } from "#core/drivers/none-cache-metrics.driver";
import { SharedCacheNamespaceDriver } from "#core/drivers/shared-cache-namespace.driver";
import { runCacheConformance } from "#testing/functions/run-cache-conformance.function";
import { WorkersCacheDriver } from "#worker/drivers/workers-cache.driver";

/** The Worker's bindings: one in-memory KV namespace that lists one key per page. */
const worker = vi.hoisted(() => {
  const values = new Map<string, string>();
  const kv = {
    get: vi.fn(async (key: string) => values.get(key) ?? null),
    put: vi.fn(async (key: string, value: string) => {
      values.set(key, value);
    }),
    delete: vi.fn(async (key: string) => {
      values.delete(key);
    }),
    list: vi.fn(async ({ prefix, cursor }: { prefix: string; cursor?: string }) => {
      const keys = [...values.keys()].filter((key) => key.startsWith(prefix)).sort();
      const index = cursor === undefined ? 0 : Number(cursor);
      const done = index + 1 >= keys.length;
      return {
        keys: keys.slice(index, index + 1).map((name) => ({ name })),
        list_complete: done,
        ...(done ? {} : { cursor: String(index + 1) }),
      };
    }),
  };
  return { values, kv, bindings: { PAGE_CACHE: kv } as Record<string, unknown> };
});

vi.mock("#worker/functions/worker-binding.function", () => ({
  workerBinding: (name: string) => worker.bindings[name],
}));

class ManualClock extends Clock {
  time = Date.parse("2026-10-24T09:00:00.000Z");

  now(): Date {
    return new Date(this.time);
  }
}

class Product {}

class Category {}

/** A driver over the `PAGE_CACHE` binding (or `binding`), with an empty namespace. */
function setup(binding = "PAGE_CACHE"): { cache: WorkersCacheDriver; clock: ManualClock } {
  worker.values.clear();
  vi.clearAllMocks();
  const clock = new ManualClock();
  const config = buildConfig(CacheConfig, {
    values: { driver: "workers", workers: { binding } },
  });
  const cache = new WorkersCacheDriver(
    config,
    new SharedCacheNamespaceDriver(),
    clock,
    new LocalCacheLockDriver(),
    new NoneCacheMetricsDriver(),
  );
  return { cache, clock };
}

describe("WorkersCacheDriver", () => {
  it("is a driver of the Cache port", () => {
    expect(setup().cache).toBeInstanceOf(Cache);
  });

  it("passes the cache conformance suite, add skipped", async () => {
    setup();
    // Each case gets a namespace unique to the run, so the one in-memory KV map serves them all.
    const results = await runCacheConformance(
      ({ namespace, clock }) =>
        new WorkersCacheDriver(
          buildConfig(CacheConfig, {
            values: { driver: "workers", workers: { binding: "PAGE_CACHE" } },
          }),
          namespace,
          clock,
          new LocalCacheLockDriver(),
          new NoneCacheMetricsDriver(),
        ),
      { skip: ["cache.add"] },
    );
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
    expect(results).toHaveLength(5);
  });

  it("rejects add: Workers KV has no atomic set-if-absent", async () => {
    const { cache } = setup();
    await expect(
      cache.add(CacheKey.of(Product, "req-1"), true, Duration.minutes(10)),
    ).rejects.toThrow(new TypeError("WorkersCacheDriver does not support add"));
  });

  it("refuses to start when the Worker has no KV namespace under the binding name", () => {
    expect(() => setup("MISSING")).toThrow(/MISSING/);
  });

  it("writes with KV's 60-second floor, yet a shorter lifetime ends on the clock", async () => {
    const { cache, clock } = setup();
    const key = CacheKey.of(Product, "prd_1");
    await cache.put(key, "short", Duration.seconds(5));
    expect(worker.kv.put).toHaveBeenLastCalledWith("/Product:prd_1", expect.any(String), {
      expirationTtl: 60,
    });
    await expect(cache.get(key)).resolves.toBe("short");
    clock.time += 5000;
    await expect(cache.get(key)).resolves.toBeUndefined();
    await cache.put(key, "long", Duration.seconds(90.5));
    expect(worker.kv.put).toHaveBeenLastCalledWith("/Product:prd_1", expect.any(String), {
      expirationTtl: 91,
    });
  });

  it("remembers a load", async () => {
    const { cache } = setup();
    const load = vi.fn(async () => ({ rows: [1, 2] }));
    await cache.remember(CacheKey.of(Product, "page_1"), Duration.minutes(5), load);
    await expect(
      cache.remember(CacheKey.of(Product, "page_1"), Duration.minutes(5), load),
    ).resolves.toEqual({ rows: [1, 2] });
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("forgets every covered key across list pages, and nothing else", async () => {
    const { cache } = setup();
    const ttl = Duration.minutes(10);
    await cache.put(CacheKey.of(Product, "prd_1"), "base", ttl);
    await cache.put(CacheKey.of(Product, "prd_1", "en"), "en", ttl);
    await cache.put(CacheKey.of(Product, "prd_1", "ar"), "ar", ttl);
    await cache.put(CacheKey.of(Product, "prd_10"), "other", ttl);
    await cache.forget(CacheKey.of(Product, "prd_1"));
    expect(worker.kv.list).toHaveBeenCalledTimes(4);
    expect([...worker.values.keys()]).toEqual(["/Product:prd_10"]);
  });
  it("forgets a tag's entries and their marker keys", async () => {
    const { cache } = setup();
    const ttl = Duration.minutes(10);
    await cache.put(CacheKey.of(Product, "prd_1"), "one", ttl, {
      tags: [CacheKey.of(Category, "c")],
    });
    await cache.put(CacheKey.of(Product, "prd_2"), "two", ttl);
    expect(worker.values.size).toBe(3);
    await cache.forgetTag(CacheKey.of(Category, "c"));
    expect([...worker.values.keys()]).toEqual(["/Product:prd_2"]);
  });

  it("refuses a binding that lacks put or delete", () => {
    worker.bindings["HALF_KV"] = {
      get: async () => null,
      list: async () => ({ keys: [], list_complete: true }),
    };
    expect(() => setup("HALF_KV")).toThrow(/HALF_KV/);
  });

  it("refuses a key past KV's 512 bytes with a RangeError, before calling KV", async () => {
    const { cache } = setup();
    const long = CacheKey.of(Product, "x".repeat(600));
    await expect(cache.put(long, 1, Duration.minutes(1))).rejects.toThrow(RangeError);
    await expect(cache.get(long)).rejects.toThrow(/at most 512 bytes/);
    expect(worker.kv.put).not.toHaveBeenCalled();
    expect(worker.kv.get).not.toHaveBeenCalled();
  });
});
