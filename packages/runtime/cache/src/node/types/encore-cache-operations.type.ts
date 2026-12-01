/**
 * Stackra file contract:
 * Purpose: `EncoreCacheOperations`, the calls the generated `stackra-encore/<member>/cache.ts` hands the `encore`
 *          `Cache` driver: string reads and writes on its entries keyspace (an Encore `StringKeyspace`) and member
 *          writes and reads on its sets keyspace (an Encore `StringSetKeyspace`), each a closure over Encore's own
 *          method, so this package never imports `encore.dev` (ADR 0124).
 * Boundary: a type only. Lifetimes are whole milliseconds above zero; the generated file turns them into Encore's
 *           `expireIn(ms)`. `setIfNotExists` answers false for a key Encore already holds (its `CacheKeyExists`) and
 *           rejects on any other error.
 * Runtime: node
 * Governing contract: ADR 0150 (decisions 1, 2 and 4); ADR 0124 (Encore is generated); STA-2935.
 */

/** The Encore keyspace calls the `encore` cache driver runs on. */
export interface EncoreCacheOperations {
  /** The text under `key`, or `undefined` when none is stored. */
  readonly get: (key: string) => Promise<string | undefined>;

  /** Stores `text` under `key` for `milliseconds`, replacing what was there. */
  readonly set: (key: string, text: string, milliseconds: number) => Promise<void>;

  /** Stores `text` under `key` for `milliseconds` only when nothing is stored there; answers whether it stored. */
  readonly setIfNotExists: (key: string, text: string, milliseconds: number) => Promise<boolean>;

  /** Removes `key`; nothing happens when it is not stored. */
  readonly delete: (key: string) => Promise<void>;

  /** Adds `member` to the set `set` and keeps the whole set for `milliseconds` from now. */
  readonly setAdd: (set: string, member: string, milliseconds: number) => Promise<void>;

  /** Every member of the set `set`; none when it is not stored. */
  readonly setItems: (set: string) => Promise<readonly string[]>;

  /** Removes `members` from the set `set`. */
  readonly setRemove: (set: string, members: readonly string[]) => Promise<void>;

  /** Removes the set `set`. */
  readonly setDelete: (set: string) => Promise<void>;
}
