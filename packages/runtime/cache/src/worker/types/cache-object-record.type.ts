/**
 * Stackra file contract:
 * Purpose: `CacheObjectRecord`, what a `CacheObject` keeps under one storage key: an entry's text (`e:<key>`) or a set
 *          membership (`s:<encoded set>/<member>`, no text), each with the instant it stops living.
 * Boundary: a type only, internal to the `./worker` entry. The instant is the object's clock and only reclaims space:
 *           what is fresh is decided by the driver from the expiry inside the text, as with every stored cache.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0150 (decisions 1 and 2).
 */

/** One stored entry or set membership. */
export interface CacheObjectRecord {
  /** The entry's text (the driver's JSON envelope); absent for a set membership. */
  readonly text?: string;

  /** The epoch milliseconds, on the object's clock, from which the record no longer lives. */
  readonly expiresAt: number;
}
