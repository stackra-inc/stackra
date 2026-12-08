/**
 * Stackra file contract:
 * Purpose: `RestoreRequest`, a restore of one database to a new name at a point in time (ADR 0544 decision 12).
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616); ADR 0544 decision 12.
 */
/** One database restore. */
export interface RestoreRequest {
  /** The live database to restore. */
  readonly database: string;
  /** The point in time (ISO). */
  readonly target: string;
  /** The scratch node the cluster is restored onto first. */
  readonly scratchNode: string;
  /** The new database's name; `<database>_restored_<stamp>` when absent. */
  readonly newName?: string;
}
