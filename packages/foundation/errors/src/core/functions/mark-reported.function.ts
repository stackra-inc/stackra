/**
 * Stackra file contract:
 * Purpose: `markReported(error)`, records that `error` reached an `ErrorReporter`, so every outer layer that later sees
 *          the same error (a runtime catch around the pipeline's transport, a cron step's rethrow, a bundle's router)
 *          leaves it alone. `reportOnce` calls it; a layer that hands an error on without reporting never does.
 * Boundary: a primitive thrown value (a string, a number) cannot be marked and is ignored: such a value is reported
 *           wherever it is caught, which is why code throws `Error`s and refusals (ADR 0232 decision 3).
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (amendment of 2026-12-09: report once).
 */
import { reportedErrors } from "#core/functions/reported-errors.function";

/**
 * Marks `error` as reported.
 *
 * @example
 * markReported(error); // isReported(error) === true from now on, in every bundle of the process
 */
export function markReported(error: unknown): void {
  if ((typeof error === "object" && error !== null) || typeof error === "function")
    reportedErrors().add(error);
}
