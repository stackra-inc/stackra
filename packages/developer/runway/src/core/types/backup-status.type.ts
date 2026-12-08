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
  /** ISO time of the last full backup, when one exists. */
  readonly lastFull?: string;
  /** ISO time of the last differential backup, when one exists. */
  readonly lastDiff?: string;
  /** True when WAL archiving is working, so point-in-time recovery is possible. */
  readonly archiveOk: boolean;
  /** The oldest point a restore can reach (ISO time). */
  readonly oldestRestorePoint?: string;
  /** The newest point a restore can reach (ISO time). */
  readonly newestRestorePoint?: string;
  /** ISO time of the last restore drill, when one has run. */
  readonly lastDrill?: string;
}
