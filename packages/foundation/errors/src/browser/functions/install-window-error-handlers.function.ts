/**
 * Stackra file contract:
 * Purpose: `installWindowErrorHandlers(reporter, target?)`, the global handlers of a browser page (ADR 0232 amendment
 *          of 2026-12-09): an `error` event (a script error nothing caught) reports its `error`, and an
 *          `unhandledrejection` event reports its `reason`, each once through `reportOnce`. It also installs `reporter`
 *          as the page's reporter (`setGlobalErrorReporter`), so the root error boundary, which renders without a
 *          container, reports through `reportUnhandled`.
 * Boundary: listens on `target` (`globalThis` by default: a window, a web worker, any `EventTarget` global) and never
 *           calls `preventDefault`, so the browser's own console line stays. An `error` event without an error object
 *           (a cross-origin "Script error.", a resource that failed to load) carries nothing to diagnose and is
 *           skipped; a global with no `addEventListener` (server rendering) only gets the reporter. Returns the
 *           uninstall function; installing again replaces the previous installation.
 *           `@stackra/app`'s browser boot installs it; an app never calls it.
 * Runtime: browser
 * Governing contract: ADR 0232 (decision 8; amendment of 2026-12-09: report once, browser handlers built by
 *                     @stackra/app boot).
 */
import type { ErrorReporter } from "#contracts/ports/error-reporter.port";
import { reportOnce } from "#core/functions/report-once.function";
import { setGlobalErrorReporter } from "#core/functions/set-global-error-reporter.function";

/** The uninstall function of the current installation, so a second install replaces the first. */
let installed: (() => void) | undefined;

/**
 * Installs the page's global handlers that report to `reporter`.
 *
 * @param reporter - where unexpected errors go.
 * @param target - the global to listen on; `globalThis` by default.
 * @returns the function that removes them.
 * @example
 * installWindowErrorHandlers(booted.reporter);
 */
export function installWindowErrorHandlers(
  reporter: ErrorReporter,
  target: Pick<EventTarget, "addEventListener" | "removeEventListener"> = globalThis,
): () => void {
  installed?.();
  const onError = (event: Event): void => {
    const error = (event as ErrorEvent).error as unknown;
    if (error !== undefined && error !== null) reportOnce(reporter, error);
  };
  const onRejection = (event: Event): void => {
    reportOnce(reporter, (event as PromiseRejectionEvent).reason);
  };
  // A global with no events (server rendering, a test under Node) still gets the reporter for `reportUnhandled`.
  const listens = typeof target.addEventListener === "function";
  if (listens) {
    target.addEventListener("error", onError);
    target.addEventListener("unhandledrejection", onRejection);
  }
  setGlobalErrorReporter(reporter);

  const uninstall = (): void => {
    if (listens) {
      target.removeEventListener("error", onError);
      target.removeEventListener("unhandledrejection", onRejection);
    }
    setGlobalErrorReporter(undefined);
    if (installed === uninstall) installed = undefined;
  };
  installed = uninstall;
  return uninstall;
}
