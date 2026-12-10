/**
 * Stackra file contract:
 * Purpose: `GLOBAL_REPORTER_SLOT`, the registry symbol under which the process and global handlers (`./node`,
 *          `./browser`, `./native`) keep the `ErrorReporter` they report to, so code that renders or runs without a
 *          container (the root error boundary, a generated route with no reporter seam) reaches the same reporter
 *          through `reportUnhandled`.
 * Boundary: internal; not exported from an entry. `Symbol.for`, so every copy of this package in a process shares it.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (decisions 5, 6 and 8; amendment of 2026-12-09: report once).
 */

/** The `globalThis` key of the installed reporter. */
export const GLOBAL_REPORTER_SLOT: unique symbol = Symbol.for("stackra.errors.global-reporter");
