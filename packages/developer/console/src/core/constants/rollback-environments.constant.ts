/**
 * Stackra file contract:
 * Purpose: `ROLLBACK_ENVIRONMENTS`, the environments whose database a rollback may revert: dev, preview and test.
 *          Every other environment (staging, production) rolls forward only, and there a migrate run holds contract
 *          steps to their release gate. One home for `stackra db rollback` (@stackra/cli) and the database runner's
 *          `rollback` and `migrate` (@stackra/database), beside `migrationRelease`, which both share too.
 * Boundary: data only; a frozen list of environment names.
 * Runtime: isomorphic
 * Governing contract: ADR 0159 (2026-10-23 and 2026-10-24 notes: rollback on dev, preview and test databases only;
 *                     decision 3); STA-1406.
 */

/** The environments a rollback may run in. */
export const ROLLBACK_ENVIRONMENTS: readonly string[] = Object.freeze(["dev", "preview", "test"]);
