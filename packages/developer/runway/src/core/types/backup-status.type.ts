/**
 * Stackra file contract:
 * Purpose: `BackupStatus`, a cluster's pgBackRest repository: last full and differential, archive health, restore
 *          window,
 *          last drill.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616); ADR 0544 decision 12.
 */
/** A cluster's backups. */
export interface BackupStatus {
  readonly lastFull?: string;
  readonly lastDiff?: string;
  readonly archiveOk: boolean;
  /** The oldest point a restore can reach (ISO time). */
  readonly oldestRestorePoint?: string;
  readonly newestRestorePoint?: string;
  readonly lastDrill?: string;
}
