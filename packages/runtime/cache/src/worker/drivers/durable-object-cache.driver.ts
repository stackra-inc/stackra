/**
 * Stackra file contract:
 * Purpose: the Durable Object driver of the `Cache` port (`cache.driver: "durable_object"`), for a Workers service that
 *          needs a cache every isolate sees at once: each key lives in the `CacheObject` its route hashes to (one of
 *          `cache.durableObject.shards` objects bound as `cache.durableObject.binding`), so a write, a `forget` and a
 *          `forgetTag` are seen everywhere on the next read and `add` is a real set-if-absent, which the eventually
 *          consistent `workers` (KV) driver cannot give.
 * Boundary: a `StoredCacheDriver` over a text store whose calls are requests to the objects, so expiry, jitter, tags,
 *           stale-while-revalidate, single-flight and the `CacheLock` fill behave as in every other driver and the
 *           shared `runCacheConformance` suite holds. A key routes by its namespace and first two segments
 *           (`entryRoute`), so a key and the keys it covers share an object and `forget` asks one object; a shorter
 *           prefix (a whole model, `flush`) asks every shard. A tag set lives in the shard of the set's name, its members'
 *           entries in their own. The deletes `storedCache` makes in one turn (a `flush`, a `forgetTag`, a `forget` of
 *           a model) go to each shard as `forget` requests of up to 128 keys (`forgetBatcher`), so their cost in
 *           subrequests grows with the shards, not with the keys. Keys are at most 1024 characters and set names 256 (the object refuses longer ones,
 *           which rejects the call). A missing binding fails the boot with a `TypeError` naming it; a fault reaching an
 *           object rejects the call, never reads as a miss. Changing the shard count moves routes, so the cache starts
 *           empty (README). Pick `workers` for a read-mostly cache at the edge and this driver where consistency
 *           matters.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0150 (decisions 1, 2 and 4); ADR 0305 (rule 32).
 */
import type { Clock } from "@stackra/contracts";
import { Duration } from "@stackra/contracts";

import type { CacheConfig } from "#config/cache.config";
import type { Cache } from "#contracts/ports/cache.port";
import type { CacheLock } from "#contracts/ports/cache-lock.port";
import type { CacheMetrics } from "#contracts/ports/cache-metrics.port";
import type { CacheNamespace } from "#contracts/ports/cache-namespace.port";
import { StoredCacheDriver } from "#core/drivers/stored-cache.driver";
import { textEntryStore } from "#core/functions/text-entry-store.function";
import { callCacheObject } from "#worker/functions/call-cache-object.function";
import { coversOneRoute } from "#worker/functions/covers-one-route.function";
import { entryRoute } from "#worker/functions/entry-route.function";
import { forgetBatcher } from "#worker/functions/forget-batcher.function";
import { shardOf } from "#worker/functions/shard-of.function";
import { workerBinding } from "#worker/functions/worker-binding.function";
import type { DurableObjectNamespaceLike } from "#worker/types/durable-object-namespace-like.type";

/** The most keys one `forget` request carries: the object's limit, which is the runtime's batch delete. */
const FORGET_BATCH = 128;

/** `ttl` in whole milliseconds, at least one. */
const millisecondsOf = (ttl: Duration): number =>
  Math.max(1, Math.ceil(Duration.toMilliseconds(ttl)));

/**
 * `list` when it is a list of strings.
 *
 * @throws Error naming `what` when it is not.
 */
function stringsOf(list: unknown, what: string): readonly string[] {
  if (!Array.isArray(list) || list.some((item) => typeof item !== "string"))
    throw new Error(`A CacheObject answered ${what} with no list of strings`);
  return list as readonly string[];
}

/**
 * Keeps values in Durable Objects.
 *
 * @example
 * // runway.yaml, a Workers environment
 * config: { cache: { driver: durable_object, durableObject: { binding: CACHE_OBJECTS, shards: 16 } } }
 */
export class DurableObjectCacheDriver extends StoredCacheDriver<Cache> {
  /**
   * @param config - `cache.durableObject` names the binding and the shard count; `jitter` and `fill` as for every driver.
   * @param namespace - the prefix of every key; config `cache.namespace` picks it.
   * @param clock - the time source of expiry.
   * @param lock - guards a `remember(..., { lock: true })` fill across isolates; config `cache.lock` picks it.
   * @param metrics - where hits, misses, loads and evictions go; config `cache.metrics` picks it.
   * @throws TypeError when the Worker has no Durable Object namespace bound under the configured name.
   */
  constructor(
    config: CacheConfig,
    namespace: CacheNamespace,
    clock: Clock,
    lock: CacheLock,
    metrics: CacheMetrics,
  ) {
    const { binding, shards } = config.durableObject;
    const bound = workerBinding(binding) as Partial<DurableObjectNamespaceLike> | undefined;
    if (typeof bound?.idFromName !== "function" || typeof bound.get !== "function")
      throw new TypeError(
        `The durable_object cache driver needs the CacheObject namespace bound as ${binding}: ` +
          "export CacheObject from the Worker entry, bind it, or set cache.durableObject.binding",
      );
    const objects = bound as DurableObjectNamespaceLike;
    /** The shard of the entry stored under `key`. */
    const entryShard = (key: string): number => shardOf(entryRoute(key), shards);
    /** The shard of the set named `set`. */
    const setShard = (set: string): number => shardOf(set, shards);
    /** Every shard, in order. */
    const everyShard = Array.from({ length: shards }, (_, shard) => shard);
    /** Deletes one entry; the deletes of one turn go to each shard as batched `forget` requests. */
    const forget = forgetBatcher(
      (shard, keys) => callCacheObject(objects, shard, { op: "forget", keys: [...keys] }),
      FORGET_BATCH,
    );
    const keysIn = async (shard: number, prefix: string): Promise<readonly string[]> =>
      stringsOf((await callCacheObject(objects, shard, { op: "keys", prefix })).keys, "keys");
    super(
      textEntryStore({
        read: async (key) => {
          const { text } = await callCacheObject(objects, entryShard(key), { op: "get", key });
          if (text !== null && typeof text !== "string")
            throw new Error("A CacheObject answered get with no text");
          return text ?? undefined;
        },
        write: async (key, text, ttl) => {
          await callCacheObject(objects, entryShard(key), {
            op: "put",
            key,
            text,
            ttlMs: millisecondsOf(ttl),
          });
        },
        create: async (key, text, ttl) => {
          const { added } = await callCacheObject(objects, entryShard(key), {
            op: "add",
            key,
            text,
            ttlMs: millisecondsOf(ttl),
          });
          if (typeof added !== "boolean")
            throw new Error("A CacheObject answered add with no answer");
          return added;
        },
        delete: (key) => forget(entryShard(key), key),
        add: async (set, member, ttl) => {
          await callCacheObject(objects, setShard(set), {
            op: "tag",
            set,
            member,
            ttlMs: millisecondsOf(ttl),
          });
        },
        members: async (set) =>
          stringsOf(
            (await callCacheObject(objects, setShard(set), { op: "tagged", set })).members,
            "tagged",
          ),
        clear: async (set) => {
          await callCacheObject(objects, setShard(set), { op: "forgetTag", set });
        },
        keys: async (prefix) => {
          if (coversOneRoute(prefix)) return keysIn(entryShard(prefix), prefix);
          const pages = await Promise.all(everyShard.map((shard) => keysIn(shard, prefix)));
          return pages.flat();
        },
      }),
      namespace,
      clock,
      { jitter: config.jitter, fill: config.fill, lock, metrics },
    );
  }
}
