/**
 * Stackra file contract:
 * Purpose: the `Cache` conformance suite itself, and every `Cache` driver this package ships passing it in the unit
 *          tier: memory, storage, valkey, postgres, encore, workers (KV) and durable_object, each over an in-memory
 *          stand-in of its store. The suite's `cache.namespace` case is the former per-driver `CacheNamespace`
 *          conformance test (ADR 0150's enforcement, STA-1442), so every driver is still proven to keep two namespaces
 *          apart. Also: a skipped case is left out, a driver that breaks a rule is reported by case id, and a throw is
 *          a miss of its case, never a crash of the run.
 * Boundary: test only. `iovalkey`, the Worker bindings and `CacheSql` are faked in memory, so no server runs; the real
 *           Valkey run is the integration tier's. Skips, each with its reason: `storage` and `workers` have no atomic
 *           set-if-absent (their file contracts), so `add` rejects; the `postgres` stand-in maps statements to maps
 *           and does not model the conditional upsert of `create`, whose real run is @stackra/database's integration
 *           tier. The `durable_object` driver runs over real `CacheObject`s on Map-backed state.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0142; ADR 0150
 *                     (decisions 1, 2 and 4, and decision 2's enforcement); ADR 0542 (conformance plan); STA-1442.
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { Driver } from "@stackra/container";
import { fakeStorage } from "@stackra/storage/testing";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { CacheConfig } from "#config/cache.config";
import type { Cache } from "#contracts/ports/cache.port";
import { CacheSql } from "#contracts/ports/cache-sql.port";
import { LocalCacheLockDriver } from "#core/drivers/local-cache-lock.driver";
import { MemoryCacheDriver } from "#core/drivers/memory-cache.driver";
import { NoneCacheMetricsDriver } from "#core/drivers/none-cache-metrics.driver";
import { StorageCacheDriver } from "#core/drivers/storage-cache.driver";
import { EncoreCacheDriver } from "#node/drivers/encore-cache.driver";
import { PostgresCacheDriver } from "#node/drivers/postgres-cache.driver";
import { ValkeyCacheDriver } from "#node/drivers/valkey-cache.driver";
import { provideEncoreCache } from "#node/functions/provide-encore-cache.function";
import { runCacheConformance } from "#testing/functions/run-cache-conformance.function";
import type { CacheConformanceHarness } from "#testing/types/cache-conformance-harness.type";
import { memoryNamespace } from "#worker/__tests__/fixtures/durable-objects.fixture";
import { DurableObjectCacheDriver } from "#worker/drivers/durable-object-cache.driver";
import { WorkersCacheDriver } from "#worker/drivers/workers-cache.driver";
import { CacheObject } from "#worker/objects/cache.object";

/** The Encore keyspaces the `encore` driver runs on, as plain maps (no cluster runs). */
const encoreEntries = new Map<string, string>();
const encoreSets = new Map<string, Set<string>>();
provideEncoreCache("conformance", {
  get: async (key) => encoreEntries.get(key),
  set: async (key, text) => {
    encoreEntries.set(key, text);
  },
  setIfNotExists: async (key, text) => {
    if (encoreEntries.has(key)) return false;
    encoreEntries.set(key, text);
    return true;
  },
  delete: async (key) => {
    encoreEntries.delete(key);
  },
  setAdd: async (set, member) => {
    encoreSets.set(set, (encoreSets.get(set) ?? new Set()).add(member));
  },
  setItems: async (set) => [...(encoreSets.get(set) ?? [])],
  setRemove: async (set, members) => {
    for (const member of members) encoreSets.get(set)?.delete(member);
  },
  setDelete: async (set) => {
    encoreSets.delete(set);
  },
});

/** The in-memory Valkey server and the Worker bindings the mocked modules use. */
const stores = vi.hoisted(() => {
  const valkey = new Map<string, string>();
  const valkeySets = new Map<string, Set<string>>();
  const kv = new Map<string, string>();
  const namespace = {
    get: async (key: string) => kv.get(key) ?? null,
    put: async (key: string, value: string) => {
      kv.set(key, value);
    },
    delete: async (key: string) => {
      kv.delete(key);
    },
    list: async ({ prefix }: { prefix: string }) => ({
      keys: [...kv.keys()].filter((key) => key.startsWith(prefix)).map((name) => ({ name })),
      list_complete: true,
    }),
  };
  return { valkey, valkeySets, kv, bindings: { CACHE: namespace } as Record<string, unknown> };
});

vi.mock("iovalkey", () => ({
  default: class {
    get = async (key: string) => stores.valkey.get(key) ?? null;

    set = async (key: string, value: string, ...options: readonly unknown[]) => {
      if (options.includes("NX") && stores.valkey.has(key)) return null;
      stores.valkey.set(key, value);
      return "OK";
    };

    del = async (key: string) =>
      stores.valkey.delete(key) || stores.valkeySets.delete(key) ? 1 : 0;

    zadd = async (key: string, _gt: string, _score: number, member: string) => {
      stores.valkeySets.set(key, new Set([...(stores.valkeySets.get(key) ?? []), member]));
      return 1;
    };

    zremrangebyscore = async () => 0;

    pexpire = async () => 1;

    zrange = async (key: string) => [...(stores.valkeySets.get(key) ?? [])];
  },
}));

vi.mock("#worker/functions/worker-binding.function", () => ({
  workerBinding: (name: string) => stores.bindings[name],
}));

/** A secret store holding only `CACHE_VALKEY_URL`. */
class ValkeySecrets extends SecretStore {
  get(name: string): string | undefined {
    return name === "CACHE_VALKEY_URL" ? "redis://:pw@valkey.test:6379" : undefined;
  }
}

/** Runs the Postgres driver's statements over maps; prefix `like` patterns here carry no wildcard but the last `%`. */
class MapCacheSql extends Driver(CacheSql) {
  readonly entries = new Map<string, string>();

  readonly members = new Map<string, Set<string>>();

  async query(
    sql: string,
    params: readonly unknown[],
  ): Promise<readonly Record<string, unknown>[]> {
    const [first, second] = params.map(String);
    const key = first ?? "";
    if (sql.startsWith("select body from"))
      return this.entries.has(key) ? [{ body: this.entries.get(key) }] : [];
    if (sql.startsWith("select key from")) {
      const prefix = key.slice(0, -1).replaceAll(/\\(.)/g, "$1");
      return [...this.entries.keys()]
        .filter((name) => name.startsWith(prefix))
        .map((name) => ({ key: name }));
    }
    if (sql.startsWith("select member from"))
      return [...(this.members.get(key) ?? [])].map((member) => ({ member }));
    if (sql.includes("ctid")) return [];
    if (sql.startsWith("insert into") && sql.includes('"entries"'))
      this.entries.set(key, second ?? "");
    else if (sql.startsWith("insert into"))
      this.members.set(key, new Set([...(this.members.get(key) ?? []), second ?? ""]));
    else if (sql.includes('"entries"')) this.entries.delete(key);
    else this.members.delete(key);
    return [];
  }
}

/** Each shipped driver over a fresh store from the harness, with the cases it skips. */
const DRIVERS: Readonly<
  Record<
    string,
    {
      readonly make: (harness: CacheConformanceHarness) => Cache;
      readonly skip?: readonly string[];
    }
  >
> = {
  memory: {
    make: ({ namespace, clock }) =>
      new MemoryCacheDriver(
        buildConfig(CacheConfig),
        namespace,
        clock,
        new NoneCacheMetricsDriver(),
      ),
  },
  storage: {
    make: ({ namespace, clock }) =>
      new StorageCacheDriver(fakeStorage(), namespace, clock, new NoneCacheMetricsDriver()),
    skip: ["cache.add"],
  },
  valkey: {
    make: ({ namespace, clock }) =>
      new ValkeyCacheDriver(
        buildConfig(CacheConfig, { values: { driver: "valkey" }, secrets: new ValkeySecrets() }),
        namespace,
        clock,
        new LocalCacheLockDriver(),
        new NoneCacheMetricsDriver(),
      ),
  },
  postgres: {
    make: ({ namespace, clock }) =>
      new PostgresCacheDriver(
        buildConfig(CacheConfig, { values: { driver: "postgres" } }),
        new MapCacheSql(),
        namespace,
        clock,
        new LocalCacheLockDriver(),
        new NoneCacheMetricsDriver(),
      ),
    skip: ["cache.add"],
  },
  encore: {
    make: ({ namespace, clock }) =>
      new EncoreCacheDriver(
        buildConfig(CacheConfig, { values: { driver: "encore" } }),
        namespace,
        clock,
        new LocalCacheLockDriver(),
        new NoneCacheMetricsDriver(),
      ),
  },
  workers: {
    make: ({ namespace, clock }) =>
      new WorkersCacheDriver(
        buildConfig(CacheConfig, { values: { driver: "workers" } }),
        namespace,
        clock,
        new LocalCacheLockDriver(),
        new NoneCacheMetricsDriver(),
      ),
    skip: ["cache.add"],
  },
  durable_object: {
    make: ({ namespace, clock }) =>
      new DurableObjectCacheDriver(
        buildConfig(CacheConfig, {
          values: {
            driver: "durable_object",
            durableObject: { binding: "CACHE_OBJECTS", shards: 4 },
          },
        }),
        namespace,
        clock,
        new LocalCacheLockDriver(),
        new NoneCacheMetricsDriver(),
      ),
  },
};

/** Empties every stand-in store and binds a fresh namespace of cache objects. */
function resetStores(): void {
  stores.valkey.clear();
  stores.valkeySets.clear();
  stores.kv.clear();
  encoreEntries.clear();
  encoreSets.clear();
  stores.bindings["CACHE_OBJECTS"] = memoryNamespace((state) => new CacheObject(state, {}));
}

describe(runCacheConformance, () => {
  it.each(Object.keys(DRIVERS))(
    "passes the %s driver on every case it does not skip",
    async (name) => {
      resetStores();
      const driver = DRIVERS[name];
      if (driver === undefined) throw new Error(`no driver ${name}`);
      const results = await runCacheConformance(driver.make, { skip: driver.skip ?? [] });
      expect(
        results.flatMap((result) => result.mismatches.map((miss) => `${result.caseId}: ${miss}`)),
      ).toEqual([]);
      expect(results.map((result) => result.caseId)).toContain("cache.namespace");
    },
  );

  it("lists every case in order and leaves out the skipped ones", async () => {
    resetStores();
    const make = DRIVERS["memory"]?.make ?? (() => undefined as never);
    const all = await runCacheConformance(make);
    expect(all.map((result) => result.caseId)).toEqual([
      "cache.put-get",
      "cache.forget",
      "cache.tags",
      "cache.remember",
      "cache.add",
      "cache.namespace",
    ]);
    const some = await runCacheConformance(make, { skip: ["cache.add", "cache.tags"] });
    expect(some.map((result) => result.caseId)).toEqual([
      "cache.put-get",
      "cache.forget",
      "cache.remember",
      "cache.namespace",
    ]);
  });

  it("reports a cache that ignores its namespace by case, and a throw as a miss", async () => {
    resetStores();
    const results = await runCacheConformance(
      ({ clock }) =>
        new MemoryCacheDriver(
          buildConfig(CacheConfig),
          { current: () => "one-for-all" } as never,
          clock,
          new NoneCacheMetricsDriver(),
        ),
    );
    const namespace = results.find((result) => result.caseId === "cache.namespace");
    expect(namespace?.mismatches.length).toBeGreaterThan(0);
    expect(results.find((result) => result.caseId === "cache.put-get")?.mismatches).toEqual([]);
    const thrown = await runCacheConformance(() => {
      throw new Error("no store");
    });
    expect(thrown.every((result) => result.mismatches[0] === "threw: no store")).toBe(true);
  });

  it("reports a workers (KV) driver that is not told to skip add", async () => {
    resetStores();
    const results = await runCacheConformance(
      DRIVERS["workers"]?.make ?? (() => undefined as never),
    );
    const add = results.find((result) => result.caseId === "cache.add");
    expect(add?.mismatches).toEqual(["threw: WorkersCacheDriver does not support add"]);
  });
});
