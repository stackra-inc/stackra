/**
 * Stackra file contract:
 * Purpose: unit tests of `EncoreCacheDriver` and `provideEncoreCache`: the driver is the `Cache` port, refuses to start
 *          before the generated Encore cache file provides its keyspace calls, writes each entry with an Encore expiry
 *          in whole milliseconds and reads it back until the lifetime passes on the clock, indexes each key in a member
 *          set under every key that covers it (members carry their instant, dead ones are dropped, the set lives for
 *          its longest member), `forget` and `forgetTag` drop only the covered or tagged entries, and `add` is
 *          Encore's `setIfNotExists`; `provideEncoreCache` refuses a call set missing a function.
 * Boundary: test only; the calls run on an in-memory stand-in for Encore's keyspaces, so no cluster runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0150 (decisions 1, 2
 *                     and 4); STA-2935.
 */
import { buildConfig } from "@stackra/config";
import { Clock, Duration } from "@stackra/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";

import { CacheConfig } from "#config/cache.config";
import { Cache } from "#contracts/ports/cache.port";
import { CacheKey } from "#core/constants/cache-key.constant";
import { LocalCacheLockDriver } from "#core/drivers/local-cache-lock.driver";
import { NoneCacheMetricsDriver } from "#core/drivers/none-cache-metrics.driver";
import { SharedCacheNamespaceDriver } from "#core/drivers/shared-cache-namespace.driver";
import { ENCORE_CACHE } from "#node/constants/encore-cache.constant";
import { EncoreCacheDriver } from "#node/drivers/encore-cache.driver";
import { provideEncoreCache } from "#node/functions/provide-encore-cache.function";
import type { EncoreCacheOperations } from "#node/types/encore-cache-operations.type";

class ManualClock extends Clock {
  time = Date.parse("2026-11-30T09:00:00.000Z");

  now(): Date {
    return new Date(this.time);
  }
}

class Product {}

class Category {}

/** An in-memory stand-in for the entries and sets keyspaces, recording each lifetime written. */
class Keyspaces {
  readonly values = new Map<string, string>();

  readonly sets = new Map<string, Set<string>>();

  readonly lifetimes: {
    readonly kind: "set" | "entry";
    readonly key: string;
    readonly ms: number;
  }[] = [];

  readonly operations: EncoreCacheOperations = {
    get: async (key) => this.values.get(key),
    set: async (key, text, ms) => {
      this.values.set(key, text);
      this.lifetimes.push({ kind: "entry", key, ms });
    },
    setIfNotExists: async (key, text, ms) => {
      if (this.values.has(key)) return false;
      this.values.set(key, text);
      this.lifetimes.push({ kind: "entry", key, ms });
      return true;
    },
    delete: async (key) => {
      this.values.delete(key);
    },
    setAdd: async (set, member, ms) => {
      this.sets.set(set, (this.sets.get(set) ?? new Set()).add(member));
      this.lifetimes.push({ kind: "set", key: set, ms });
    },
    setItems: async (set) => [...(this.sets.get(set) ?? [])],
    setRemove: async (set, members) => {
      for (const member of members) this.sets.get(set)?.delete(member);
    },
    setDelete: async (set) => {
      this.sets.delete(set);
    },
  };
}

/** A driver over fresh keyspaces with the shared namespace, the local lock and no metrics. */
function setup(): { cache: EncoreCacheDriver; clock: ManualClock; keyspaces: Keyspaces } {
  const keyspaces = new Keyspaces();
  provideEncoreCache(keyspaces.operations);
  const clock = new ManualClock();
  const config = buildConfig(CacheConfig, { values: { driver: "encore" } });
  const cache = new EncoreCacheDriver(
    config,
    new SharedCacheNamespaceDriver(),
    clock,
    new LocalCacheLockDriver(),
    new NoneCacheMetricsDriver(),
  );
  return { cache, clock, keyspaces };
}

const TEN_MINUTES = Duration.minutes(10);

describe(EncoreCacheDriver, () => {
  afterEach(() => {
    delete ENCORE_CACHE.operations;
  });

  it("is a driver of the Cache port", () => {
    expect(setup().cache).toBeInstanceOf(Cache);
  });

  it("refuses to start before the generated Encore cache file provides its keyspaces", () => {
    const config = buildConfig(CacheConfig, { values: { driver: "encore" } });
    expect(
      () =>
        new EncoreCacheDriver(
          config,
          new SharedCacheNamespaceDriver(),
          new ManualClock(),
          new LocalCacheLockDriver(),
          new NoneCacheMetricsDriver(),
        ),
    ).toThrow(/config\.cache\.driver: encore/);
  });

  it("writes each entry with an Encore expiry and reads it back until the lifetime passes", async () => {
    const { cache, clock, keyspaces } = setup();
    const key = CacheKey.of(Product, "prd_1");
    await cache.put(key, { id: "prd_1" }, TEN_MINUTES);
    expect(keyspaces.lifetimes).toContainEqual({
      kind: "entry",
      key: "/Product:prd_1",
      ms: 600_000,
    });
    await expect(cache.get(key)).resolves.toEqual({ id: "prd_1" });
    clock.time += Duration.toMilliseconds(TEN_MINUTES);
    await expect(cache.get(key)).resolves.toBeUndefined();
  });

  it("indexes each key under the keys that cover it, with its instant, and keeps the set for its longest member", async () => {
    const { cache, clock, keyspaces } = setup();
    const start = clock.time;
    await cache.put(CacheKey.of(Product, "prd_1", "en"), "en", TEN_MINUTES);
    expect([...(keyspaces.sets.get("k//Product:prd_1") ?? [])]).toEqual([
      `${start + 600_000}:/Product:prd_1:en`,
    ]);
    await cache.put(CacheKey.of(Product, "prd_1", "ar"), "ar", Duration.seconds(1));
    // The shorter member does not shorten the set: it still lives as long as the ten-minute one.
    expect(
      keyspaces.lifetimes.filter((row) => row.key === "k//Product:prd_1").map((row) => row.ms),
    ).toEqual([600_000, 600_000]);
  });

  it("drops members past their instant and the same key's earlier member when the set is written again", async () => {
    const { cache, clock, keyspaces } = setup();
    await cache.put(CacheKey.of(Product, "prd_1", "en"), "en", Duration.seconds(1));
    await cache.put(CacheKey.of(Product, "prd_3", "en"), "first", Duration.seconds(5));
    clock.time += 1000;
    await cache.put(CacheKey.of(Product, "prd_3", "en"), "second", TEN_MINUTES);
    expect([...(keyspaces.sets.get("k//Product") ?? [])]).toEqual([
      `${clock.time + 600_000}:/Product:prd_3:en`,
    ]);
  });

  it("forgets every covered key from its set, and nothing else", async () => {
    const { cache, keyspaces } = setup();
    await cache.put(CacheKey.of(Product, "prd_1"), "base", TEN_MINUTES);
    await cache.put(CacheKey.of(Product, "prd_1", "en"), "en", TEN_MINUTES);
    await cache.put(CacheKey.of(Product, "prd_10"), "other", TEN_MINUTES);
    await cache.forget(CacheKey.of(Product, "prd_1"));
    expect([...keyspaces.values.keys()]).toEqual(["/Product:prd_10"]);
    expect(keyspaces.sets.has("k//Product:prd_1")).toBe(false);
  });

  it("forgets the entries carrying a tag", async () => {
    const { cache } = setup();
    const tag = CacheKey.of(Category, "cat_1");
    await cache.put(CacheKey.of(Product, "prd_1"), "one", TEN_MINUTES, { tags: [tag] });
    await cache.put(CacheKey.of(Product, "prd_2"), "two", TEN_MINUTES);
    await cache.forgetTag(tag);
    await expect(cache.get(CacheKey.of(Product, "prd_1"))).resolves.toBeUndefined();
    await expect(cache.get(CacheKey.of(Product, "prd_2"))).resolves.toBe("two");
  });

  it("adds through setIfNotExists, answering whether the cluster stored it", async () => {
    const { cache, keyspaces } = setup();
    const key = CacheKey.of(Product, "req-1");
    await expect(cache.add(key, true, Duration.seconds(120))).resolves.toBe(true);
    await expect(cache.add(key, true, Duration.seconds(120))).resolves.toBe(false);
    expect(keyspaces.lifetimes.filter((row) => row.key === "/Product:req-1")).toEqual([
      { kind: "entry", key: "/Product:req-1", ms: 120_000 },
    ]);
  });

  it("ignores set members it did not write", async () => {
    const { cache, keyspaces } = setup();
    keyspaces.sets.set("k//Product:prd_1", new Set(["not-a-member", "x:/Product:prd_1:en"]));
    await cache.put(CacheKey.of(Product, "prd_1", "fr"), "fr", TEN_MINUTES);
    expect([...(keyspaces.sets.get("k//Product:prd_1") ?? [])]).toHaveLength(1);
  });
});

describe(provideEncoreCache, () => {
  it("refuses a call set missing a function", () => {
    const { operations } = new Keyspaces();
    expect(() =>
      provideEncoreCache({
        ...operations,
        setItems: undefined,
      } as unknown as EncoreCacheOperations),
    ).toThrow(/setItems/);
  });
});
