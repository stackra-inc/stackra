/**
 * Stackra file contract:
 * Purpose: `installNativeErrorHandlers(reporter, globals?)`, the global handlers of a React Native app (ADR 0232
 *          decision 5): every error that reaches `ErrorUtils`' global handler is reported once and then handed to the
 *          handler that was there before (React Native's red box in development, its crash in a release build), and
 *          every promise rejected with no handler is reported once through Hermes's rejection tracker. It also
 *          installs `reporter` as the app's reporter (`setGlobalErrorReporter`), so screens and boundaries without the
 *          container reach it through `reportUnhandled`.
 * Boundary: imports nothing from `react-native`; reads the globals structurally and skips one that is absent. The
 *           previous global handler always runs after the report, so the platform's own crash behaviour is unchanged.
 *           Returns the uninstall function, which puts the previous handler back (Hermes's tracker cannot be turned
 *           off; once uninstalled it reports nothing). `@stackra/app`'s native boot installs it; an app never calls
 *           it.
 * Runtime: react-native
 * Governing contract: ADR 0232 (decision 5; amendment of 2026-12-09: report once, built by @stackra/app boot).
 */
import type { ErrorReporter } from "#contracts/ports/error-reporter.port";
import { reportOnce } from "#core/functions/report-once.function";
import { setGlobalErrorReporter } from "#core/functions/set-global-error-reporter.function";
import type { NativeErrorGlobals } from "#native/types/native-error-globals.type";

/** The uninstall function of the current installation, so a second install replaces the first. */
let installed: (() => void) | undefined;

/**
 * Installs the app's global handlers that report to `reporter`.
 *
 * @param reporter - where unexpected errors go.
 * @param globals - where `ErrorUtils` and `HermesInternal` are read; `globalThis` by default.
 * @returns the function that removes them.
 * @example
 * installNativeErrorHandlers(booted.reporter);
 */
export function installNativeErrorHandlers(
  reporter: ErrorReporter,
  globals: NativeErrorGlobals = globalThis as unknown as NativeErrorGlobals,
): () => void {
  installed?.();
  let active = true;
  const utils = globals.ErrorUtils;
  const previous = utils?.getGlobalHandler();
  utils?.setGlobalHandler((error, isFatal) => {
    if (active) reportOnce(reporter, error);
    previous?.(error, isFatal);
  });
  globals.HermesInternal?.enablePromiseRejectionTracker?.({
    allRejections: true,
    onUnhandled: (_id, rejection) => {
      if (active) reportOnce(reporter, rejection);
    },
  });
  setGlobalErrorReporter(reporter);

  const uninstall = (): void => {
    active = false;
    if (previous !== undefined) utils?.setGlobalHandler(previous);
    setGlobalErrorReporter(undefined);
    if (installed === uninstall) installed = undefined;
  };
  installed = uninstall;
  return uninstall;
}
