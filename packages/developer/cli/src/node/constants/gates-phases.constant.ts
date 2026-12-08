/**
 * Stackra file contract:
 * Purpose: `GATES_PHASES`, the `stackra check` phases `stackra gates` runs, the gates a run of a Stackra app cannot
 *          finish without (STA-3633): `validate`'s phases (config, structure, docs, catalogues), the no-bypass imports
 *          (`bypass`), `stackra gen --check` (`gen`) and the board checker with zero findings (`design`).
 * Boundary: data only; names from `CHECK_PHASES`, which `stackra gates` runs in that order. The tests, typecheck and
 *           lint stay `stackra check`'s and `verify`'s: the gates are the fast, structural bar every run must clear.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); STA-3633 (the four gates).
 */

/** The phases of the gate, by name. */
export const GATES_PHASES: readonly string[] = [
  "config",
  "structure",
  "docs",
  "catalogues",
  "bypass",
  "gen",
  "design",
];
