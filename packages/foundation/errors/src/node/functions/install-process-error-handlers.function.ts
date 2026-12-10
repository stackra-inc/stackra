/**
 * Stackra file contract:
 * Purpose: `installProcessErrorHandlers(reporter, options?)`, the process-level handlers of a Node service (ADR 0232
 *          decision 6): an `uncaughtException` is reported once, the reporter's sends are flushed for at most
 *          `flushTimeoutMs`, and the process exits 1, because its state can no longer be trusted (Node's own
 *          rule); an `unhandledRejection` is reported once and the process keeps serving, since one forgotten promise
 *          must not take every call in flight down with it. It also installs `reporter` as the process's reporter
 *          (`setGlobalErrorReporter`), so code with no container reaches it through `reportUnhandled`.
 * Boundary: returns the uninstall function, which removes both listeners and the global reporter; installing again
 *           replaces the previous installation, so a test or a second boot never stacks listeners. Reports go
 *           through `reportOnce`, so an error a request boundary reported already is not reported again. `@stackra/app`
 *           boot installs it on the server target; a service never calls it.
 * Runtime: node
 * Governing contract: ADR 0232 (decision 6; amendment of 2026-12-09: report once, built by @stackra/app boot);
 *                     ADR 0184 (decision 6: crashes go to Sentry).
 */
import type { ErrorReporter } from "#contracts/ports/error-reporter.port";
import { reportOnce } from "#core/functions/report-once.function";
import { setGlobalErrorReporter } from "#core/functions/set-global-error-reporter.function";
import type { ProcessErrorHandlerOptions } from "#node/types/process-error-handler-options.type";

/** How long an uncaught exception waits for the reporter's sends by default. */
const FLUSH_TIMEOUT_MS = 2000;

/** The uninstall function of the current installation, so a second install replaces the first. */
let installed: (() => void) | undefined;

/** Waits for `reporter`'s sends when it buffers them, for at most `timeoutMs`; never rejects. */
async function flushed(reporter: ErrorReporter, timeoutMs: number): Promise<void> {
  const flush = (reporter as ErrorReporter & { flush?: unknown }).flush;
  if (typeof flush !== "function") return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
    // the deadline alone never keeps the process alive
    (timer as { unref?: () => void }).unref?.();
  });
  try {
    await Promise.race([
      Promise.resolve()
        .then(() => (flush as () => unknown).call(reporter))
        .catch(() => undefined),
      deadline,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Installs the process handlers that report to `reporter`.
 *
 * @returns the function that removes them.
 * @example
 * const uninstall = installProcessErrorHandlers(booted.reporter);
 * // on shutdown
 * uninstall();
 */
export function installProcessErrorHandlers(
  reporter: ErrorReporter,
  options: ProcessErrorHandlerOptions = {},
): () => void {
  installed?.();
  const timeoutMs = options.flushTimeoutMs ?? FLUSH_TIMEOUT_MS;
  const exit = options.exit ?? ((code: number) => process.exit(code));

  const onException = (error: unknown): void => {
    reportOnce(reporter, error);
    void flushed(reporter, timeoutMs).then(() => exit(1));
  };
  const onRejection = (reason: unknown): void => {
    reportOnce(reporter, reason);
  };

  process.on("uncaughtException", onException);
  process.on("unhandledRejection", onRejection);
  setGlobalErrorReporter(reporter);

  const uninstall = (): void => {
    process.off("uncaughtException", onException);
    process.off("unhandledRejection", onRejection);
    setGlobalErrorReporter(undefined);
    if (installed === uninstall) installed = undefined;
  };
  installed = uninstall;
  return uninstall;
}
