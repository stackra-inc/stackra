/**
 * Stackra file contract:
 * Purpose: `LicenceClockStore`, where an install keeps its licence clock's high-water mark: the latest trusted time it
 *          has ever seen, so an offline standing never runs on a clock that was set back (STA-3976 F9).
 * Boundary: a type only. The host implements it over whatever survives a restart on the install (a file next to the
 *           licence, a database row, a KV key); `trustedLicenceTime` is its only reader and writer. A store that loses
 *           the mark only loses the protection, never a licence: the floor then falls back to the file's `issued`.
 * Runtime: isomorphic
 * Governing contract: ADR 0178 (decision 4, amendment 2026-12-09: a trusted time for the offline standing).
 */

/** The persisted high-water mark of an install's licence clock. */
export interface LicenceClockStore {
  /** The stored mark, or `undefined` when none was written yet. */
  readonly read: () => Promise<Date | undefined> | Date | undefined;

  /** Replaces the stored mark. */
  readonly write: (at: Date) => Promise<void> | void;
}
