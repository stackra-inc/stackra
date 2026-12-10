/**
 * Stackra file contract:
 * Purpose: `setGlobalErrorReporter(reporter)`, installs (or, with `undefined`, removes) the reporter
 *          `globalErrorReporter()` and `reportUnhandled` reach. The process and global handlers of `./node`,
 *          `./browser` and `./native` call it when they are installed and uninstalled.
 * Boundary: one reporter per process; a second install replaces the first. Stored under `GLOBAL_REPORTER_SLOT` on
 *           `globalThis`, so every bundle shares it.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (decisions 5, 6 and 8; amendment of 2026-12-09: report once).
 */
import type { ErrorReporter } from "#contracts/ports/error-reporter.port";
import { GLOBAL_REPORTER_SLOT } from "#core/constants/global-reporter-slot.constant";

/** `globalThis` seen as the holder of the installed reporter. */
type Holder = { [GLOBAL_REPORTER_SLOT]?: ErrorReporter };

/**
 * Installs `reporter` as the process's reporter, or removes it.
 *
 * @example
 * setGlobalErrorReporter(booted.reporter);
 */
export function setGlobalErrorReporter(reporter: ErrorReporter | undefined): void {
  // `Reflect`, so the slot is removed (not left as `undefined`) with a symbol key the linter accepts
  if (reporter === undefined) Reflect.deleteProperty(globalThis, GLOBAL_REPORTER_SLOT);
  else (globalThis as unknown as Holder)[GLOBAL_REPORTER_SLOT] = reporter;
}
