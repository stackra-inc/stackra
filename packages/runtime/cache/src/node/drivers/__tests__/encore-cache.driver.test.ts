/**
 * Stackra file contract:
 * Purpose: unit tests of `EncoreCacheDriver` and `provideEncoreCache`: the driver is the `Cache` port, refuses to start
 *          before the generated Encore cache file provides its keyspace calls, writes each entry with an Encore expiry
 *          in whole milliseconds and reads it back until the lifetime passes on the clock, indexes each key in a member
 *          set under every key that covers it (members carry their instant, dead ones are dropped, the set lives for
 *          its longest member, even when a concurrent add with a shorter entry writes last), `forget` and `forgetTag` drop
 *          only the covered or tagged entries, and `add` is
 *          Encore's `setIfNotExists`; `provideEncoreCache` refuses a call set missing a function and an empty member
 *          key, and keeps one slot per member: two members in one process each run on their own keyspaces, chosen by
 *          config `cache.encore.member`, and several members with none chosen are refused (STA-2949).
 * Boundary: test only; the calls run on an in-memory stand-in for Encore's keyspaces, so no cluster runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0150 (decisions 1, 2
 *                     and 4); STA-2935; STA-2949.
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

/** An in-memory stand-in for the entries and sets keyspaces, recording each lifetime written; a set expires on the clock. */
class Keyspaces {
  readonly values = new Map<string, string>();

  readonly sets = new Map<string, Set<string>>();

  /** When each set goes: as in Encore, every write to a set replaces the whole set's expiry. */
  readonly setUntil = new Map<string, number>();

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
      this.expire(set);
      this.sets.set(set, (this.sets.get(set) ?? new Set()).add(member));
      if (this.clock !== undefined) this.setUntil.set(set, this.clock.time + ms);
      this.lifetimes.push({ kind: "set", key: set, ms });
    },
    setItems: async (set) => {
      this.expire(set);
      return [...(this.sets.get(set) ?? [])];
    },
    setRemove: async (set, members) => {
      for (const member of members) this.sets.get(set)?.delete(member);
    },
    setDelete: async (set) => {
      this.sets.delete(set);
    },
  };

  constructor(readonly clock?: ManualClock) {}

  /** Drops `set` when its expiry has passed on the clock, as Redis would. */
  private expire(set: string): void {
    const until = this.setUntil.get(set);
    if (this.clock !== undefined && until !== undefined && until <= this.clock.time) {
      this.sets.delete(set);
      this.setUntil.delete(set);
    }
  }
}

/** A promise that settles once its `open` is called: what holds one concurrent call until another is done. */
function gate(): { readonly passed: Promise<void>; readonly open: () => void } {
  let settle: (() => void) | undefined;
  const passed = new Promise<void>((resolve) => {
    settle = resolve;
  });
  return { passed, open: () => settle?.() };
}

/** A driver over fresh keyspaces with the shared namespace, the local lock and no metrics. */
function setup(): { cache: EncoreCacheDriver; clock: ManualClock; keyspaces: Keyspaces } {
  const clock = new ManualClock();
  const keyspaces = new Keyspaces(clock);
  provideEncoreCache("shop", keyspaces.operations);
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
    ENCORE_CACHE.members.clear();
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

  it("keeps a tag set alive for its longest entry when a concurrent shorter add writes last, so forgetTag finds it", async () => {
    const { cache, clock, keyspaces } = setup();
    const tag = CacheKey.of(Category, "cat_1");
    const tagSet = "t//Category:cat_1";
    // Both adds read the tag set before either writes; the hour-long entry is written first, the minute-long one last.
    let reads = 0;
    const { passed: readsDone, open: bothRead } = gate();
    const { passed: longDone, open: longWritten } = gate();
    const { setItems, setAdd } = keyspaces.operations;
    provideEncoreCache("shop", {
      ...keyspaces.operations,
      setItems: async (set) => {
        if (set === tagSet && reads < 2) {
          reads += 1;
          if (reads === 2) bothRead();
          await readsDone;
        }
        return setItems(set);
      },
      setAdd: async (set, member, ms) => {
        if (set === tagSet && member.endsWith("/Product:prd_short")) await longDone;
        await setAdd(set, member, ms);
        if (set === tagSet && member.endsWith("/Product:prd_long")) longWritten();
      },
    });
    const racing = new EncoreCacheDriver(
      buildConfig(CacheConfig, { values: { driver: "encore" } }),
      new SharedCacheNamespaceDriver(),
      clock,
      new LocalCacheLockDriver(),
      new NoneCacheMetricsDriver(),
    );
    await Promise.all([
      racing.put(CacheKey.of(Product, "prd_long"), "long", Duration.hours(1), { tags: [tag] }),
      racing.put(CacheKey.of(Product, "prd_short"), "short", Duration.minutes(1), { tags: [tag] }),
    ]);
    // Past the short entry's minute: the set must still name the hour-long entry.
    clock.time += Duration.toMilliseconds(Duration.minutes(2));
    await racing.forgetTag(tag);
    expect(keyspaces.values.has("/Product:prd_long")).toBe(false);
    await expect(cache.get(CacheKey.of(Product, "prd_long"))).resolves.toBeUndefined();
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
      provideEncoreCache("shop", {
        ...operations,
        setItems: undefined,
      } as unknown as EncoreCacheOperations),
    ).toThrow(/setItems/);
  });

  it("refuses an empty member key", () => {
    expect(() => provideEncoreCache("", new Keyspaces().operations)).toThrow(/member key/);
  });
});

/** A driver whose config names `member` (empty: none named). */
function driverOf(member: string): EncoreCacheDriver {
  return new EncoreCacheDriver(
    buildConfig(CacheConfig, { values: { driver: "encore", encore: { member } } }),
    new SharedCacheNamespaceDriver(),
    new ManualClock(),
    new LocalCacheLockDriver(),
    new NoneCacheMetricsDriver(),
  );
}

describe("one Encore cache slot per member (STA-2949)", () => {
  afterEach(() => {
    ENCORE_CACHE.members.clear();
  });

  it("keeps each member on its own keyspaces when two members provide calls in one process", async () => {
    const shop = new Keyspaces();
    const billing = new Keyspaces();
    provideEncoreCache("shop", shop.operations);
    provideEncoreCache("billing", billing.operations);
    await driverOf("shop").put(CacheKey.of(Product, "prd_1"), "shop value", TEN_MINUTES);
    await driverOf("billing").put(CacheKey.of(Product, "prd_1"), "billing value", TEN_MINUTES);
    expect([...shop.values.values()].join()).toContain("shop value");
    expect([...shop.values.values()].join()).not.toContain("billing value");
    expect([...billing.values.values()].join()).toContain("billing value");
    expect([...billing.values.values()].join()).not.toContain("shop value");
  });

  it("keeps the first member's slot when a later member provides its calls", async () => {
    const shop = new Keyspaces();
    provideEncoreCache("shop", shop.operations);
    provideEncoreCache("billing", new Keyspaces().operations);
    await driverOf("shop").put(CacheKey.of(Product, "prd_1"), "kept", TEN_MINUTES);
    expect(shop.values.size).toBe(1);
  });

  it("refuses to choose when several members provided calls and config names none", () => {
    provideEncoreCache("shop", new Keyspaces().operations);
    provideEncoreCache("billing", new Keyspaces().operations);
    expect(() => driverOf("")).toThrow(/cache\.encore\.member/);
  });

  it("refuses a named member that provided no calls", () => {
    provideEncoreCache("shop", new Keyspaces().operations);
    expect(() => driverOf("billing")).toThrow(/`billing`/);
  });

  it("runs on the only member's calls when config names none, as a one-member app does", async () => {
    const shop = new Keyspaces();
    provideEncoreCache("shop", shop.operations);
    await driverOf("").put(CacheKey.of(Product, "prd_1"), "only", TEN_MINUTES);
    expect(shop.values.size).toBe(1);
  });
});
