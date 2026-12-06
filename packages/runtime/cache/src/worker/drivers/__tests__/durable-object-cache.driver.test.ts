/**
 * Stackra file contract:
 * Purpose: unit tests of `DurableObjectCacheDriver`: it is the `Cache` port, finds its namespace by the configured
 *          binding and refuses to start without one; it passes the shared conformance suite with one shard and with
 *          many, `add` included; a key and the keys it covers live in one object, so `forget` of a record asks one
 *          object while `forget` of a model asks every shard; a flush deletes in batches per shard, not one request per
 *          key; a tag set lives in its own shard; two drivers over one
 *          namespace (two isolates) see each other's writes, forgets and adds at once; and a fault reaching an object
 *          rejects the call instead of reading as a miss.
 * Boundary: test only; the binding lookup (`cloudflare:workers`) is mocked with an in-memory namespace of real
 *           `CacheObject`s over Map-backed state, so no workerd runs. The workerd run is the `worker` tier's.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decisions 4 and 5; conformance plan); ADR 0150 (decisions 1, 2
 *                     and 4).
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
import { memoryNamespace } from "#worker/__tests__/fixtures/durable-objects.fixture";
import type { MemoryNamespace } from "#worker/__tests__/fixtures/durable-objects.fixture";
import { DurableObjectCacheDriver } from "#worker/drivers/durable-object-cache.driver";
import { entryRoute } from "#worker/functions/entry-route.function";
import { shardName } from "#worker/functions/shard-name.function";
import { shardOf } from "#worker/functions/shard-of.function";
import { CacheObject } from "#worker/objects/cache.object";

/** The Worker's bindings, which a test fills with a namespace of cache objects. */
const worker = vi.hoisted(() => ({ bindings: {} as Record<string, unknown> }));

vi.mock("#worker/functions/worker-binding.function", () => ({
  workerBinding: (name: string) => worker.bindings[name],
}));

class ManualClock extends Clock {
  time = Date.parse("2026-12-06T09:00:00.000Z");

  now(): Date {
    return new Date(this.time);
  }
}

class Product {}

class Category {}

const TEN_MINUTES = Duration.minutes(10);

/** A fresh namespace of cache objects bound as `binding`. */
function bind(binding = "CACHE_OBJECTS"): MemoryNamespace<CacheObject> {
  const namespace = memoryNamespace((state) => new CacheObject(state, {}));
  worker.bindings = { [binding]: namespace };
  return namespace;
}

/** A driver over the bound namespace with `shards` shards, on the shared namespace and `clock`. */
function driver(
  shards = 8,
  clock: Clock = new ManualClock(),
  binding = "CACHE_OBJECTS",
): DurableObjectCacheDriver {
  return new DurableObjectCacheDriver(
    buildConfig(CacheConfig, {
      values: { driver: "durable_object", durableObject: { binding, shards } },
    }),
    new SharedCacheNamespaceDriver(),
    clock,
    new LocalCacheLockDriver(),
    new NoneCacheMetricsDriver(),
  );
}

/** The calls each object answered, by name, then cleared. */
function takeCalls(namespace: MemoryNamespace<CacheObject>): Map<string, number> {
  const calls = new Map(namespace.calls);
  namespace.calls.clear();
  return calls;
}

describe(DurableObjectCacheDriver, () => {
  it("is a driver of the Cache port", () => {
    bind();
    expect(driver()).toBeInstanceOf(Cache);
  });

  it("refuses to start when the Worker has no namespace under the binding name", () => {
    bind();
    expect(() => driver(8, new ManualClock(), "MISSING_OBJECTS")).toThrow(TypeError);
    expect(() => driver(8, new ManualClock(), "MISSING_OBJECTS")).toThrow(/MISSING_OBJECTS/);
  });

  it.each([1, 3, 16])(
    "passes the cache conformance suite with %i shards, add included",
    async (shards) => {
      bind();
      const results = await runCacheConformance(
        ({ namespace, clock }) =>
          new DurableObjectCacheDriver(
            buildConfig(CacheConfig, {
              values: {
                driver: "durable_object",
                durableObject: { binding: "CACHE_OBJECTS", shards },
              },
            }),
            namespace,
            clock,
            new LocalCacheLockDriver(),
            new NoneCacheMetricsDriver(),
          ),
      );
      expect(results.flatMap((result) => result.mismatches)).toEqual([]);
      expect(results).toHaveLength(6);
    },
  );

  it("keeps a record's keys in one object, so forgetting it asks one object", async () => {
    const namespace = bind();
    const cache = driver(8);
    await cache.put(CacheKey.of(Product, "prd_1"), "base", TEN_MINUTES);
    await cache.put(CacheKey.of(Product, "prd_1", "en"), "en", TEN_MINUTES);
    const home = shardName(shardOf(entryRoute(`/${CacheKey.of(Product, "prd_1")}`), 8));
    expect([...takeCalls(namespace).keys()]).toEqual([home]);
    await cache.forget(CacheKey.of(Product, "prd_1"));
    expect([...takeCalls(namespace).keys()]).toEqual([home]);
    await expect(cache.get(CacheKey.of(Product, "prd_1", "en"))).resolves.toBeUndefined();
  });

  it("asks every shard to forget a whole model", async () => {
    const namespace = bind();
    const cache = driver(4);
    for (let index = 0; index < 20; index += 1)
      await cache.put(CacheKey.of(Product, `prd_${index}`), index, TEN_MINUTES);
    takeCalls(namespace);
    await cache.forget(CacheKey.of(Product));
    const calls = takeCalls(namespace);
    expect([...calls.keys()].toSorted()).toEqual(["shard-0", "shard-1", "shard-2", "shard-3"]);
    for (let index = 0; index < 20; index += 1)
      await expect(cache.get(CacheKey.of(Product, `prd_${index}`))).resolves.toBeUndefined();
  });

  it("batches the deletes of a flush by shard instead of one request per key", async () => {
    const namespace = bind();
    const cache = driver(2);
    for (let index = 0; index < 300; index += 1)
      await cache.put(CacheKey.of(Product, `prd_${index}`), index, TEN_MINUTES);
    takeCalls(namespace);
    await cache.flush();
    const calls = [...takeCalls(namespace).values()].reduce((sum, count) => sum + count, 0);
    // two shards: one listing each, then 300 deletes in requests of at most 128 keys
    expect(calls).toBeLessThanOrEqual(2 + Math.ceil(300 / 128) + 2);
    for (let index = 0; index < 300; index += 1)
      await expect(cache.get(CacheKey.of(Product, `prd_${index}`))).resolves.toBeUndefined();
  });

  it("keeps a tag set in the shard of its name", async () => {
    const namespace = bind();
    const cache = driver(8);
    const tag = CacheKey.of(Category, "cat_1");
    await cache.put(CacheKey.of(Product, "prd_1"), "one", TEN_MINUTES, { tags: [tag] });
    const setShard = shardName(shardOf(`t//${tag}`, 8));
    const state = namespace.states.get(setShard);
    expect([...(state?.values.keys() ?? [])].some((key) => key.startsWith("s:"))).toBe(true);
    await cache.forgetTag(tag);
    await expect(cache.get(CacheKey.of(Product, "prd_1"))).resolves.toBeUndefined();
  });

  it("is consistent across isolates: a write, a forget and an add are seen at once", async () => {
    bind();
    const clock = new ManualClock();
    const [one, two] = [driver(8, clock), driver(8, clock)];
    const key = CacheKey.of(Product, "prd_9");
    await one.put(key, "from one", TEN_MINUTES);
    await expect(two.get(key)).resolves.toBe("from one");
    await two.forget(key);
    await expect(one.get(key)).resolves.toBeUndefined();
    const nonce = CacheKey.of(Product, "nonce");
    const answers = await Promise.all(
      [one, two, one, two].map((cache, index) => cache.add(nonce, index, TEN_MINUTES)),
    );
    expect(answers.filter(Boolean)).toHaveLength(1);
  });

  it("rejects a call when an object cannot be reached, instead of reading a miss", async () => {
    const namespace = bind();
    const cache = driver(8);
    const key = CacheKey.of(Product, "prd_1");
    namespace.failNext(shardName(shardOf(entryRoute(`/${key}`), 8)));
    await expect(cache.get(key)).rejects.toThrow(/Network connection lost/);
  });

  it("rejects a key longer than an object takes, naming the field", async () => {
    bind();
    const cache = driver(8);
    await expect(cache.put(CacheKey.of(Product, "x".repeat(1100)), 1, TEN_MINUTES)).rejects.toThrow(
      /answered 400 to put: .*key/,
    );
  });
});
