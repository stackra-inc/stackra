/**
 * Stackra file contract:
 * Purpose: `reportOnce(reporter, error, context?)`, the one way framework code hands an unexpected error to an
 *          `ErrorReporter`: it reports `error` unless it was reported already, then marks it, so each thrown error
 *          reaches the reporter exactly once however many layers catch it (ADR 0232 amendment of 2026-12-09). The
 *          layer that ends an error's journey (answers it, retries it, dead-letters it, swallows it or carries on past
 *          it) reports; a layer that rethrows reports only when nothing outside it would, and the mark keeps the
 *          layers around it quiet.
 * Boundary: never throws: a reporter that throws is ignored, so reporting never adds a second failure. The error is
 *           marked before the reporter runs, so a reporter that rethrows into a handler cannot loop. Refusals are not
 *           filtered here (a refusal is an answer, not a fault, and callers do not report one); `reporter` may be
 *           `undefined` (no reporter bound), in which case nothing is reported or marked.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (decision 8; amendment of 2026-12-09: report once); ADR 0184 (decision 6).
 */
import type { ErrorReporter } from "#contracts/ports/error-reporter.port";
import type { ErrorReportContext } from "#contracts/types/error-report-context.type";
import { isReported } from "#core/functions/is-reported.function";
import { markReported } from "#core/functions/mark-reported.function";

/**
 * Reports `error` once.
 *
 * @returns whether this call reported it (`false` when it was reported before or no reporter is given).
 * @example
 * catch (error) {
 *   reportOnce(reporter, error, { correlationId });
 *   batch.retryAll();
 * }
 */
export function reportOnce(
  reporter: ErrorReporter | undefined,
  error: unknown,
  context?: ErrorReportContext,
): boolean {
  if (reporter === undefined || isReported(error)) return false;
  markReported(error);
  try {
    reporter.report(error, context);
  } catch {
    // a reporter never throws; if one does, the caller's own answer still stands
  }
  return true;
}
