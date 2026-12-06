/**
 * Stackra file contract:
 * Purpose: `CacheObjectState`, the state of one Durable Object as a `CacheObject` reads it: transactional storage with
 *          a prefix listing and batch delete, and the object's one alarm, which reclaims records that stopped living.
 * Boundary: a type only, structurally a subset of the runtime's own `DurableObjectState`, so this package needs no
 *           Workers type package. Every member is the runtime's own, so the object calls them on the storage
 *           (never detached, which the runtime refuses).
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */

/** The transactional storage of one Durable Object, as a `CacheObject` uses it. */
interface CacheObjectStorage {
  /** The value under `key`, or `undefined` when none is stored. */
  readonly get: <T>(key: string) => Promise<T | undefined>;
  /** Stores `value` under `key`. */
  readonly put: (key: string, value: unknown) => Promise<void>;
  /** Removes each of `keys` (at most 128); answers how many were stored. */
  readonly delete: (keys: string[]) => Promise<number>;
  /**
   * The stored keys that start with `options.prefix`, with their values, in key order: at most `limit` of them, and
   * only those after `startAfter` when it is given.
   */
  readonly list: <T>(options: {
    readonly prefix: string;
    readonly limit?: number;
    readonly startAfter?: string;
  }) => Promise<Map<string, T>>;
  /** Runs `work` in one storage transaction: every write lands together, or none when `work` throws. */
  readonly transaction: <T>(work: (txn: CacheObjectStorage) => Promise<T>) => Promise<T>;
  /** The epoch milliseconds the object's alarm is set for, or `null` when none is set. */
  readonly getAlarm: () => Promise<number | null>;
  /** Sets the object's one alarm for `scheduledTime` (epoch milliseconds), replacing any earlier one. */
  readonly setAlarm: (scheduledTime: number) => Promise<void>;
}

/** The state of one Durable Object. */
export interface CacheObjectState {
  /** The object's transactional storage. */
  readonly storage: CacheObjectStorage;
}
