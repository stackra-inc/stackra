/**
 * Stackra file contract:
 * Purpose: `REPORTED_ERRORS_SLOT`, the registry symbol of the one `WeakSet` of errors already handed to an
 *          `ErrorReporter`, kept on `globalThis` so every copy of this package in a process (another bundle, a
 *          generated client, a worker entry) reads the same set: an error reported by the pipeline's transport is
 *          never reported again by the runtime layer around it (ADR 0232 amendment of 2026-12-09, report once).
 * Boundary: internal; not exported from an entry. `Symbol.for` makes the same symbol in every realm of a process. The
 *           set holds errors weakly, so it never keeps a thrown error alive.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (decision 8; amendment of 2026-12-09: report once).
 */

/** The `globalThis` key of the reported-errors set. */
export const REPORTED_ERRORS_SLOT: unique symbol = Symbol.for("stackra.errors.reported");
