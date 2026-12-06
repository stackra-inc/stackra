/**
 * Stackra file contract:
 * Purpose: `DurableObjectStorageLike`, a Durable Object's transactional storage as `RealtimeRoomObject` uses it: get,
 *          put, delete, list by prefix, and the alarm.
 * Boundary: a structural subset of the Workers `DurableObjectStorage`, so no Cloudflare type package is needed and a
 *           test can pass an in-memory fake (ADR 0542 decision 5).
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */

/** The object's storage, as the room uses it. */
export interface DurableObjectStorageLike {
  /** The value under `key`, or `undefined`. */
  get: (key: string) => Promise<unknown>;

  /** Stores `value` under `key`. */
  put: (key: string, value: unknown) => Promise<void>;

  /** Removes `keys`, answering how many existed. */
  delete: (keys: string[]) => Promise<number>;

  /** Every entry whose key starts with `prefix`. */
  list: (options: { readonly prefix: string }) => Promise<Map<string, unknown>>;

  /** When the alarm is set to fire (epoch milliseconds), or `null`. */
  getAlarm: () => Promise<number | null>;

  /** Sets the alarm to fire at `time` (epoch milliseconds), replacing any other. */
  setAlarm: (time: number) => Promise<void>;
}
