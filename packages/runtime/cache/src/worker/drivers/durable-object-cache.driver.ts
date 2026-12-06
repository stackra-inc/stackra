/**
 * Stackra file contract:
 * Purpose: the Durable Object driver of the `Cache` port (`cache.driver: "durable_object"`), for a Workers service that
 *          needs a cache every isolate sees at once: each key lives in the `CacheObject` its namespaced key hashes to
 *          (one of `cache.durableObject.shards` objects bound as `cache.durableObject.binding`), so a write, a
 *          `forget` and a `forgetTag` are seen everywhere on the next read and `add` is a real set-if-absent, which the
 *          eventually consistent `workers` (KV) driver cannot give.
 * Boundary: built on the package's stored-cache machinery (lane `cache-locks` moves it to `StoredCacheDriver` with an
 *           entry store over the objects), so expiry, jitter, tags, stale-while-revalidate and single-flight behave as
 *           in every other driver and the shared `runCacheConformance` suite holds. Tags are kept in the shard of the
 *           tag. A missing binding fails the boot with a `TypeError` naming it. Pick `workers` for a read-mostly cache
 *           at the edge and this driver where consistency matters.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0150 (decisions 1, 2 and 4).
 */
import { Driver } from "@stackra/container";
import type { Clock, Duration } from "@stackra/contracts";

import type { CacheConfig } from "#config/cache.config";
import { Cache } from "#contracts/ports/cache.port";
import type { CacheLock } from "#contracts/ports/cache-lock.port";
import type { CacheMetrics } from "#contracts/ports/cache-metrics.port";
import type { CacheNamespace } from "#contracts/ports/cache-namespace.port";
import type { CacheKey } from "#contracts/types/cache-key.type";
import type { CachePutOptions } from "#contracts/types/cache-put-options.type";
import type { CacheRememberOptions } from "#contracts/types/cache-remember-options.type";

/** The message of a stub method that lane `cache-locks` fills. */
const NOT_YET =
  "not implemented in contract: DurableObjectCacheDriver (STA-3397, lane cache-locks)";

/**
 * Keeps values in Durable Objects.
 *
 * @example
 * // runway.yaml, a Workers environment
 * config: { cache: { driver: durable_object } }
 */
export class DurableObjectCacheDriver extends Driver(Cache) {
  /** The binding name and shard count (`cache.durableObject`), the jitter and the fill wait. */
  protected readonly config: CacheConfig;

  /** The prefix of every key. */
  protected readonly namespace: CacheNamespace;

  /** The time source of expiry. */
  protected readonly clock: Clock;

  /** Guards a `remember(..., { lock: true })` fill across isolates. */
  protected readonly lock: CacheLock;

  /** Where hits, misses, loads and evictions go. */
  protected readonly metrics: CacheMetrics;

  /**
   * @param config - `cache.durableObject` names the binding and the shard count.
   * @param namespace - the prefix of every key; config `cache.namespace` picks it.
   * @param clock - the time source of expiry.
   * @param lock - guards a locked fill; config `cache.lock` picks it.
   * @param metrics - config `cache.metrics` picks it.
   */
  constructor(
    config: CacheConfig,
    namespace: CacheNamespace,
    clock: Clock,
    lock: CacheLock,
    metrics: CacheMetrics,
  ) {
    super();
    this.config = config;
    this.namespace = namespace;
    this.clock = clock;
    this.lock = lock;
    this.metrics = metrics;
  }

  /**
   * `get` of the port, declared by the contract.
   *
   * @throws Error always, until lane `cache-locks` fills it.
   */
  get<T>(_key: CacheKey): Promise<T | undefined> {
    throw new Error(NOT_YET);
  }

  /**
   * `put` of the port, declared by the contract.
   *
   * @throws Error always, until lane `cache-locks` fills it.
   */
  put<T>(_key: CacheKey, _value: T, _ttl: Duration, _options?: CachePutOptions): Promise<void> {
    throw new Error(NOT_YET);
  }

  /**
   * `remember` of the port, declared by the contract.
   *
   * @throws Error always, until lane `cache-locks` fills it.
   */
  remember<T>(
    _key: CacheKey,
    _ttl: Duration,
    _load: () => T | Promise<T>,
    _options?: CacheRememberOptions,
  ): Promise<T> {
    throw new Error(NOT_YET);
  }

  /**
   * `add` of the port, declared by the contract.
   *
   * @throws Error always, until lane `cache-locks` fills it; then a real set-if-absent.
   */
  override add<T>(_key: CacheKey, _value: T, _ttl: Duration): Promise<boolean> {
    throw new Error(NOT_YET);
  }

  /**
   * `forget` of the port, declared by the contract.
   *
   * @throws Error always, until lane `cache-locks` fills it.
   */
  forget(_key: CacheKey): Promise<void> {
    throw new Error(NOT_YET);
  }

  /**
   * `forgetTag` of the port, declared by the contract.
   *
   * @throws Error always, until lane `cache-locks` fills it.
   */
  forgetTag(_tag: CacheKey): Promise<void> {
    throw new Error(NOT_YET);
  }
}
