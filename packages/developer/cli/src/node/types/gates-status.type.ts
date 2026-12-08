/**
 * Stackra file contract:
 * Purpose: `GatesStatus`, the verdict of a `stackra gates` run: `green` when every phase passed or did not apply,
 *          `red` when one failed, `gap` when one could not run (its tool is not installed, or CI let it skip), so
 *          nothing proves it would have passed.
 * Boundary: type only; `gatesStatus` derives it from the phase rows.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); STA-3633 (a run ends green, with a finding, or with a gap).
 */

/** The gate's verdict. */
export type GatesStatus = "green" | "red" | "gap";
