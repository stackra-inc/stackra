/**
 * Stackra file contract:
 * Purpose: `LockHold`, what a `LockObject` keeps under one held key: who holds it, the acquire attempt that took it,
 *          the fencing token once committed and the instant the hold lapses.
 * Boundary: a type only, internal to the `./worker` entry; stored as a plain value in the object's transactional
 *           storage under `hold:<key>`. It names no tenant and keeps no value: a lock key is an opaque string.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0149 (decisions 2 and 3).
 */

/** One held key. */
export interface LockHold {
  /** The id of the `Locks` that holds it. */
  readonly owner: string;

  /** The acquire attempt that took it, so a rollback drops only its own keys. */
  readonly nonce: string;

  /** The fencing token; absent while a lease across shards waits for its `commit`. */
  readonly token?: number;

  /** The epoch milliseconds, on the object's clock, from which the hold no longer counts. */
  readonly expiresAt: number;
}
