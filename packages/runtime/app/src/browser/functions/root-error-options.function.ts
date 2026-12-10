/**
 * Stackra file contract:
 * Purpose: `rootErrorOptions`, the React root callbacks every browser root is created with, so each render error React
 *          catches in a boundary or misses entirely reaches the reporter once: through `reportOnce`, so an error a
 *          route adapter reported (a loader's) or the root boundary reported is not reported again.
 * Boundary: reports only; the boundary still renders the error page. Not exported.
 * Runtime: browser
 * Governing contract: ADR 0232 (decision 8: report once; amendment of 2026-12-09); ADR 0295 (decision 8).
 */
import { reportOnce } from "@stackra/errors";
import type { ErrorReporter } from "@stackra/errors/contracts";
import type { RootOptions } from "react-dom/client";

/**
 * The root callbacks that report to `reporter`.
 *
 * @example
 * createRoot(element, rootErrorOptions(reporter));
 */
export function rootErrorOptions(reporter: ErrorReporter): {
  readonly onCaughtError: NonNullable<RootOptions["onCaughtError"]>;
  readonly onUncaughtError: NonNullable<RootOptions["onUncaughtError"]>;
} {
  return {
    onCaughtError: (error) => void reportOnce(reporter, error),
    onUncaughtError: (error) => void reportOnce(reporter, error),
  };
}
