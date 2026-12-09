/**
 * Stackra file contract:
 * Purpose: `ResealOptions`, one step of `EncryptedFieldsResealService.reseal`: where to resume and how many rows to
 *          read, and whether it also moves values sealed before a row binding.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0367 (decisions 7 to 9: a resumable run keeps its cursor); gap gov7 (stackra-312); ADR
 *                     0476 (as amended 2026-12-09: `rebind`, STA-3977 F5).
 */

/** Options of one re-seal step. */
export interface ResealOptions {
  /** The cursor the previous step returned; absent for the first step. */
  readonly after?: string | number | undefined;

  /** Rows read in this step; 500 when absent. */
  readonly limit?: number | undefined;

  /**
   * Also moves each value of a `HasEncryptedFields({ bindRow })` model that was sealed before the row binding to its
   * row-bound context (STA-3977 F5). Refused for a model that does not bind its rows.
   */
  readonly rebind?: boolean | undefined;
}
