/**
 * Stackra file contract:
 * Purpose: `reportUnhandled(error, context?)`, `reportOnce` with the reporter the app's boot installed
 *          (`globalErrorReporter()`), for code that sees an unexpected error but holds no container: the root error
 *          boundary, a generated route with no reporter seam, a handler of a global event.
 * Boundary: never throws; does nothing before handlers are installed, or for an error already reported (the mark of
 *           `reportOnce`), so a boundary that renders an error React already reported adds no second report.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (decisions 5, 6 and 8; amendment of 2026-12-09: report once).
 */
import type { ErrorReportContext } from "#contracts/types/error-report-context.type";
import { globalErrorReporter } from "#core/functions/global-error-reporter.function";
import { reportOnce } from "#core/functions/report-once.function";

/**
 * Reports `error` once to the installed reporter.
 *
 * @returns whether this call reported it.
 * @example
 * useEffect(() => void reportUnhandled(error), [error]);
 */
export function reportUnhandled(error: unknown, context?: ErrorReportContext): boolean {
  return reportOnce(globalErrorReporter(), error, context);
}
