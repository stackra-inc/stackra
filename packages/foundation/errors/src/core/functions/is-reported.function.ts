/**
 * Stackra file contract:
 * Purpose: `isReported(error)`, whether `error` already reached an `ErrorReporter` in this process: it was marked by
 *          `markReported` (through `reportOnce`), or it is an `AggregateError` whose every member was (a cron firing
 *          whose steps each reported their own failure throws one).
 * Boundary: pure read of the process's reported-errors set; a primitive is never reported. An empty `AggregateError`
 *           counts as not reported, so a failure is never hidden by an empty wrapper.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (amendment of 2026-12-09: report once).
 */
import { reportedErrors } from "#core/functions/reported-errors.function";

/**
 * Whether `error` was reported already.
 *
 * @example
 * if (!isReported(error)) reporter.report(error);
 */
export function isReported(error: unknown): boolean {
  if ((typeof error !== "object" || error === null) && typeof error !== "function") return false;
  if (reportedErrors().has(error)) return true;
  return (
    error instanceof AggregateError &&
    error.errors.length > 0 &&
    error.errors.every((member: unknown) => isReported(member))
  );
}
