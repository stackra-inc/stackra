/**
 * Stackra file contract:
 * Purpose: the Encore driver of the `Cache` port (`driver: "encore"`), for a service on Encore: entries in the Encore
 *          cache cluster the generated app declares (Redis in the cloud, Encore's own locally), shared by every
 *          instance of the service, with tags, stale-while-revalidate and, through `CacheLock`, one load across
 *          instances.
 * Boundary: imports no `encore.dev` (ADR 0124): it runs on the keyspace calls `provideEncoreCache` was handed by the
 *           generated `cache.ts`, and refuses to start without them. Each value is JSON with its expiry on the `Clock`,
 *           written with an Encore expiry so the cluster reclaims it; `add` is Encore's `setIfNotExists`, atomic on the
 *           cluster. A set (the keys a key covers, the keys carrying a tag) is a member set in the sets keyspace, each
 *           member stored as `<instant>:<key>`, the instant its entry may go: an add drops the members already past it
 *           (and the same key's earlier members) and keeps the set alive for its longest member, so `forget` and
 *           `forgetTag` read one set and never scan. Encore has no "extend only" expiry and each write sets the set's
 *           whole lifetime, so a concurrent add with a shorter entry, written last, would cut the set short and a later
 *           `forgetTag` would miss the longer entry. So an add reads the set again after its write and, while a live
 *           member outlives the lifetime it wrote, writes again with that member's: the last write is always followed
 *           by a read that sees every member, so the set never ends before its longest live member. Single-flight is
 *           per process.
 *           The calls are the member's own (`provideEncoreCache` keeps one slot per member): config
 *           `cache.encore.member` picks it, and when it is empty the one member that provided calls is used; several
 *           and no choice is refused at construction, never shared (STA-2949).
 * Runtime: node
 * Governing contract: ADR 0150 (decisions 1, 2 and 4); ADR 0124 (Encore is generated); ADR 0305 (rule 32); STA-2935;
 *                     STA-2949.
 */
import { type Clock, Duration } from "@stackra/contracts";

import type { CacheConfig } from "#config/cache.config";
import type { Cache } from "#contracts/ports/cache.port";
import type { CacheLock } from "#contracts/ports/cache-lock.port";
import type { CacheMetrics } from "#contracts/ports/cache-metrics.port";
import type { CacheNamespace } from "#contracts/ports/cache-namespace.port";
import { StoredCacheDriver } from "#core/drivers/stored-cache.driver";
import { textEntryStore } from "#core/functions/text-entry-store.function";
import { ENCORE_CACHE } from "#node/constants/encore-cache.constant";
import type { EncoreCacheOperations } from "#node/types/encore-cache-operations.type";

/** Between a set member's instant and its key. */
const MARK = ":";

/** A set member's instant and key, or `undefined` for text that is not a member this driver wrote. */
function memberOf(item: string): { readonly until: number; readonly key: string } | undefined {
  const at = item.indexOf(MARK);
  if (at < 1) return undefined;
  const until = Number(item.slice(0, at));
  return Number.isSafeInteger(until) ? { until, key: item.slice(at + 1) } : undefined;
}

/** The live member (past `now`) with the latest instant, with its stored text, or `undefined` when none is live. */
function longestOf(
  items: readonly string[],
  now: number,
): { readonly item: string; readonly until: number } | undefined {
  let longest: { readonly item: string; readonly until: number } | undefined;
  for (const item of items) {
    const stored = memberOf(item);
    if (stored !== undefined && stored.until > now && stored.until > (longest?.until ?? 0))
      longest = { item, until: stored.until };
  }
  return longest;
}

/** Whole milliseconds of a lifetime, at least one. */
function millisecondsOf(ttl: Duration): number {
  return Math.max(1, Math.ceil(Duration.toMilliseconds(ttl)));
}

/**
 * The keyspace calls of the driver's member: the one config `cache.encore.member` names, else the only member's.
 *
 * @throws TypeError when no member provided calls, the named member did not, or several did and none is named.
 */
function operationsOf(member: string): EncoreCacheOperations {
  const provided = ENCORE_CACHE.members;
  if (provided.size === 0)
    throw new TypeError(
      "The encore cache driver needs the Encore cache the generated app declares: select " +
        "`config.cache.driver: encore` in runway.yaml and run `stackra gen`, so stackra-encore/<member>/cache.ts " +
        "declares the cluster and its keyspaces",
    );
  const members = [...provided.keys()].map((key) => `\`${key}\``).join(", ");
  if (member !== "") {
    const named = provided.get(member);
    if (named === undefined)
      throw new TypeError(
        `The encore cache driver runs on the member \`${member}\` (config \`cache.encore.member\`), but only ` +
          `${members} provided Encore keyspaces; run \`stackra gen\` for it, or name a member that did`,
      );
    return named;
  }
  const [only] = provided.values();
  if (provided.size === 1 && only !== undefined) return only;
  throw new TypeError(
    `Several members provided Encore cache keyspaces in this process (${members}); set config ` +
      "`cache.encore.member` to the member key, so a member never caches on another member's keyspaces",
  );
}

/**
 * Keeps values in the Encore cache cluster of the generated app.
 *
 * @example
 * // runway.yaml: config.cache: { driver: encore, lock: locks } — gen then declares the cluster and its keyspaces
 * await cache.remember(CacheKey.of(Product, id), Duration.minutes(10), () => this.load(id), { lock: true });
 */
export class EncoreCacheDriver extends StoredCacheDriver<Cache> {
  /**
   * @param config - the lifetime jitter and the cross-instance fill wait.
   * @param namespace - the prefix of every key; the shared namespace unless config `cache.namespace` selects another.
   * @param clock - the time source of expiry.
   * @param lock - guards a `remember(..., { lock: true })` fill across instances; config `cache.lock` picks it.
   * @param metrics - where hits, misses, loads and evictions go; config `cache.metrics` picks it.
   * @throws TypeError when the generated Encore cache file has not provided its keyspaces.
   */
  constructor(
    config: CacheConfig,
    namespace: CacheNamespace,
    clock: Clock,
    lock: CacheLock,
    metrics: CacheMetrics,
  ) {
    const encore = operationsOf(config.encore.member);
    super(
      textEntryStore({
        read: (key) => encore.get(key),
        write: (key, text, ttl) => encore.set(key, text, millisecondsOf(ttl)),
        create: (key, text, ttl) => encore.setIfNotExists(key, text, millisecondsOf(ttl)),
        delete: (key) => encore.delete(key),
        add: async (set, member, ttl) => {
          const now = clock.now().getTime();
          const until = now + millisecondsOf(ttl);
          let longest = until;
          const dropped: string[] = [];
          for (const item of await encore.setItems(set)) {
            const stored = memberOf(item);
            // Past its instant, not this driver's, or this key's earlier member: dropped, so a set stays small.
            if (
              stored === undefined ||
              stored.until <= now ||
              (stored.key === member && stored.until <= until)
            )
              dropped.push(item);
            else longest = Math.max(longest, stored.until);
          }
          let written = longest;
          await encore.setAdd(set, `${until}${MARK}${member}`, written - now);
          if (dropped.length > 0) await encore.setRemove(set, dropped);
          // A concurrent add may have written a shorter lifetime after ours: extend until no live member outlives it.
          for (;;) {
            const outliving = longestOf(await encore.setItems(set), clock.now().getTime());
            if (outliving === undefined || outliving.until <= written) break;
            written = outliving.until;
            await encore.setAdd(set, outliving.item, written - clock.now().getTime());
          }
        },
        members: async (set) => {
          const now = clock.now().getTime();
          const keys = new Set<string>();
          for (const item of await encore.setItems(set)) {
            const stored = memberOf(item);
            if (stored !== undefined && stored.until > now) keys.add(stored.key);
          }
          return [...keys];
        },
        clear: (set) => encore.setDelete(set),
      }),
      namespace,
      clock,
      { jitter: config.jitter, fill: config.fill, lock, metrics },
    );
  }
}
