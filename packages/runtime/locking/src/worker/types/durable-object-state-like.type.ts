/**
 * Stackra file contract:
 * Purpose: `DurableObjectStateLike`, the state of one Durable Object as @stackra/locking reads it: the transactional
 *          storage a `LockObject` keeps its holds and its fencing counter in, plus the listing and the alarm it sweeps
 *          lapsed holds with.
 * Boundary: a type only, structurally a subset of the runtime's own `DurableObjectState`, so this package needs no
 *           Workers type package. `list`, `getAlarm` and `setAlarm` are optional: the runtime always has them, while a
 *           test fake may leave them out, and then lapsed holds are only reclaimed when their key is taken again.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */

/** The transactional storage of one Durable Object, as a `LockObject` uses it. */
interface DurableObjectStorageLike {
  /** The value under `key`, or `undefined` when none is stored. */
  readonly get: <T>(key: string) => Promise<T | undefined>;
  /** Stores `value` under `key`. */
  readonly put: (key: string, value: unknown) => Promise<void>;
  /** Removes `key`; `true` when something was stored there. */
  readonly delete: (key: string) => Promise<boolean>;
  /** Runs `work` in one storage transaction: every write lands together, or none when `work` throws. */
  readonly transaction: <T>(work: (txn: DurableObjectStorageLike) => Promise<T>) => Promise<T>;
  /** Every stored key that starts with `options.prefix`, with its value, in key order. */
  readonly list?: <T>(options: { readonly prefix: string }) => Promise<Map<string, T>>;
  /** The epoch milliseconds the object's alarm is set for, or `null` when none is set. */
  readonly getAlarm?: () => Promise<number | null>;
  /** Sets the object's one alarm for `scheduledTime` (epoch milliseconds), replacing any earlier one. */
  readonly setAlarm?: (scheduledTime: number) => Promise<void>;
}

/** The state of one Durable Object. */
export interface DurableObjectStateLike {
  /** The object's transactional storage. */
  readonly storage: DurableObjectStorageLike;
}
