/**
 * Stackra file contract:
 * Purpose: `RefusalSeverity`, how hard a catalogued gen finding stops a run: `refusal` blocks writing, `staged` is a
 *          refusal reported as a warning until gen runs strict (`STAGED_REFUSAL_CODES`), and `warning` prints and
 *          never blocks (STA-340).
 * Boundary: a type only. `REFUSAL_CATALOGUE` gives every code one severity; a test holds `staged` equal to
 *           `STAGED_REFUSAL_CODES`, so the published catalogue and the downgrade never disagree.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 22: every refusal has a code, a position and a fix); STA-340 (warnings and
 *                     the staged refusals); STA-3294 question 8 (the published refusal catalogue).
 */

/** How hard a catalogued finding stops a run. */
export type RefusalSeverity = "refusal" | "staged" | "warning";
