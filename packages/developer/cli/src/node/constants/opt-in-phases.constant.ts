/**
 * Stackra file contract:
 * Purpose: `OPT_IN_PHASES`, the `stackra check` phases that run only on request: the unit and integration test tiers
 *          (`test`, `test-int`). `--with-tests` (and `stackra verify`) adds both; `--only` may name either alone. Every
 *          other phase runs by default.
 * Boundary: data only; `parseCheckOptions` reads it.
 * Runtime: node
 * Governing contract: ADR 0182 (decision 1: the test tiers); ADR 0282 (decision 3); the CI/CD ownership design of
 *                     2026-12-04 (STA-3278: the integration tier joins `stackra check`).
 */

/** The phases `--with-tests` adds. */
export const OPT_IN_PHASES: ReadonlySet<string> = new Set(["test", "test-int"]);
