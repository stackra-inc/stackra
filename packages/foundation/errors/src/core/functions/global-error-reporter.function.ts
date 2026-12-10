/**
 * Stackra file contract:
 * Purpose: `globalErrorReporter()`, the reporter the process and global handlers of `./node`, `./browser` and
 *          `./native` installed (`setGlobalErrorReporter`), kept under `GLOBAL_REPORTER_SLOT` on `globalThis` so every
 *          copy of this package in the process reads the same one.
 * Boundary: the install functions set it and their uninstall clears it; app code reads it through `reportUnhandled`.
 *           `undefined` until an app boot installs handlers.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (decisions 5, 6 and 8; amendment of 2026-12-09: report once).
 */
import type { ErrorReporter } from "#contracts/ports/error-reporter.port";
import { GLOBAL_REPORTER_SLOT } from "#core/constants/global-reporter-slot.constant";

/** `globalThis` seen as the holder of the installed reporter. */
type Holder = { [GLOBAL_REPORTER_SLOT]?: ErrorReporter };

/**
 * The installed reporter, or `undefined` before any boot installed handlers.
 *
 * @example
 * reportOnce(globalErrorReporter(), error);
 */
export function globalErrorReporter(): ErrorReporter | undefined {
  return (globalThis as unknown as Holder)[GLOBAL_REPORTER_SLOT];
}
