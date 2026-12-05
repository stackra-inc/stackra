/**
 * Stackra file contract:
 * Purpose: `ThreadStorage`, the part of a Cloudflare Durable Object's transactional storage the edge thread store
 *          uses: read one key, write several at once, delete keys, and list keys by prefix from a start key.
 * Boundary: a type only, written structurally so this entry needs no Workers types: a `DurableObjectState`'s
 *           `storage` fits it as it is. One Durable Object per thread (or per person) gives the single writer the
 *           thread log needs; its input gates keep each append whole.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 14: the `./edge` entry, the Durable Object thread store).
 */

/** The Durable Object storage the edge thread store reads and writes. */
export interface ThreadStorage {
  /** The value under `key`, `undefined` when none. */
  readonly get: <T>(key: string) => Promise<T | undefined>;

  /** Writes every entry at once. */
  readonly put: <T>(entries: Record<string, T>) => Promise<void>;

  /** Deletes `keys`; resolves with how many existed. */
  readonly delete: (keys: string[]) => Promise<number>;

  /** The entries whose key starts with `prefix`, in key order, from `start` when given. */
  readonly list: <T>(options: {
    readonly prefix: string;
    readonly start?: string;
  }) => Promise<Map<string, T>>;
}
