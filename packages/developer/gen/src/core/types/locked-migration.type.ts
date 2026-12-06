/**
 * Stackra file contract:
 * Purpose: `LockedMigration`, one entry of the `migrations` section of a member's `stackra.manifest.json`: a compiled
 *          migration's id and the SHA-256 of what it compiled to. The section lists them in apply order. An entry
 *          that `stackra gen --adopt-existing-migrations` took into the first lock although it breaks a 0.34 check
 *          (a banned statement, or an authoring rule it only meets frozen) carries `grandfathered: true`, so a
 *          reviewer can see which applied migrations were never held to those checks.
 * Boundary: a type only. `compileMigrations` writes the section after it orders the migrations; `migrationLockOf` reads
 *           it back from the committed manifest; `checkMigrationLock` and `orderMigrations` judge the next run by it.
 * Runtime: isomorphic
 * Governing contract: ADR 0159 (2026-10-23 note: gen locks each compiled migration with a SHA-256 in
 *                     `stackra.manifest.json`); STA-2160 (a locked migration is frozen); STA-2877 (the one-time
 *                     adoption of a 0.33 app's applied migrations).
 */

/** One locked migration. */
export interface LockedMigration {
  /** `<module>.<NNNN>_<snake stem>` (`billing.0001_create_invoices`). */
  readonly id: string;

  /** The lowercase hex SHA-256 of its compiled `after` ids and steps (`migrationSha256`). */
  readonly sha256: string;

  /**
   * `true` when `stackra gen --adopt-existing-migrations` locked it although it holds a banned statement or meets a
   * newer authoring rule only frozen (STA-2877). An audit mark only: like every locked migration it is released and
   * frozen because the lock names it, and it is still refused when it compiles to another SHA-256. Gen carries the
   * mark from the committed lock into every later one; absent on every other entry.
   */
  readonly grandfathered?: true;
}
