/**
 * Stackra file contract:
 * Purpose: `ConsoleErrorReporterDriver`, the reporter `bootApp` falls back to when the wiring binds no `ErrorReporter`
 *          driver (or when boot itself failed), so an unexpected error is still written somewhere a developer looks.
 *          - `verbose` (a developer machine or a test: `bootApp` sets it when the running environment is `dev` or
 *            `test` and the bundle is no production build): the error as it is, stack and message, after the call's
 *            correlation id when the caller gave one.
 *          - otherwise (a deployed environment, or a boot that failed before the environment was known): one JSON line,
 *            `{ level: "error", event: "errors.unreported", name, code?, correlationId? }`, which names the error's
 *            class and refusal or driver code but never its message, stack, cause or fields, since any of them may
 *            hold the personal data or secret the reporter exists to keep out of logs (ADR 0232 amendment of
 *            2026-12-09).
 * Boundary: built by `bootApp` and the target runtimes only, never listed in a wiring; not exported. Never throws. The
 *           dev fallback this package uses itself; `internal`, so no host selects it (ADR 0266 2026-10-28 note). Safe
 *           by default: `new ConsoleErrorReporterDriver()` is the quiet form.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (decision 8; amendment of 2026-12-09: the production fallback prints no raw error);
 *                     ADR 0294 (decision 16 Driver row); ADR 0184 (decision 5: logs carry no personal data).
 */
import { Driver } from "@stackra/container";
import { ErrorReporter } from "@stackra/errors/contracts";
import type { ErrorReportContext } from "@stackra/errors/contracts";

/**
 * Writes each reported error to the console: whole on a developer machine, as a one-line summary elsewhere.
 *
 * @example
 * const reporter = container.has(ErrorReporter)
 *   ? container.get(ErrorReporter)
 *   : new ConsoleErrorReporterDriver({ verbose: environment === "dev" });
 */
export class ConsoleErrorReporterDriver extends Driver(ErrorReporter, { internal: true }) {
  /** Whether the whole error is written (a developer machine) or only its summary line. */
  readonly verbose: boolean;

  /**
   * @param options - `verbose`: write the whole error; `false` (the summary line) by default.
   */
  constructor(options: { readonly verbose?: boolean } = {}) {
    super();
    this.verbose = options.verbose === true;
  }

  /** Writes `error` to `console.error`; a failing console is ignored, so reporting never adds a second failure. */
  report(error: unknown, context?: ErrorReportContext): void {
    try {
      if (!this.verbose) {
        // oxlint-disable-next-line no-console -- reason: the fallback reporter's one job is the console
        console.error(JSON.stringify(summaryOf(error, context)));
        return;
      }
      // oxlint-disable-next-line no-console -- reason: the fallback reporter's one job is the console
      if (context?.correlationId === undefined) console.error(error);
      // oxlint-disable-next-line no-console -- reason: the same, naming the call the client was answered for
      else console.error(`correlationId ${context.correlationId}:`, error);
    } catch {
      // nowhere left to write
    }
  }
}

/** The summary line of `error`: its class name and string `code`, and the call's id; nothing it carries. */
function summaryOf(
  error: unknown,
  context: ErrorReportContext | undefined,
): Record<string, string> {
  const code =
    typeof error === "object" && error !== null ? (error as { code?: unknown }).code : undefined;
  return {
    level: "error",
    event: "errors.unreported",
    name: error instanceof Error ? error.name : typeof error,
    ...(typeof code === "string" ? { code } : {}),
    ...(context?.correlationId === undefined ? {} : { correlationId: context.correlationId }),
  };
}
