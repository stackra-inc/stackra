/**
 * Stackra file contract:
 * Purpose: `reportedErrors()`, the one `WeakSet` of errors already reported in this process, created on first use
 *          under `REPORTED_ERRORS_SLOT` on `globalThis`.
 * Boundary: internal; `markReported` and `isReported` are its only readers. A `WeakSet` rather than a property on the
 *           error, so a frozen or non-extensible error is marked too and the error itself is never changed.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (amendment of 2026-12-09: report once).
 */
import { REPORTED_ERRORS_SLOT } from "#core/constants/reported-errors-slot.constant";

/** `globalThis` seen as the holder of the set. */
type Holder = { [REPORTED_ERRORS_SLOT]?: WeakSet<object> };

/**
 * The process's reported-errors set.
 *
 * @example
 * reportedErrors().add(error);
 */
export function reportedErrors(): WeakSet<object> {
  const holder = globalThis as unknown as Holder;
  holder[REPORTED_ERRORS_SLOT] ??= new WeakSet<object>();
  return holder[REPORTED_ERRORS_SLOT];
}
