/**
 * Stackra file contract:
 * Purpose: `DeletionConfirmation`, what archive and drop need beyond protection being off: the live database name typed
 *          again and, for drop, a backup taken within the hour.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
/** The operator's confirmation of a destructive call. */
export interface DeletionConfirmation {
  /** Must equal the live database name. */
  readonly name: string;
  /** For drop: the id of a final backup taken within the hour. */
  readonly finalBackupId?: string;
  /** For drop: when that backup finished (ISO time). */
  readonly finalBackupAt?: string;
}
