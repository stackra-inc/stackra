/**
 * Stackra file contract:
 * Purpose: `ProcessErrorHandlerOptions`, what `installProcessErrorHandlers` takes beside the reporter: how long an
 *          uncaught exception waits for the reporter's sends before the process exits, and the exit itself (a test
 *          passes a spy; a server keeps the default `process.exit`).
 * Boundary: a type only.
 * Runtime: node
 * Governing contract: ADR 0232 (decision 6; amendment of 2026-12-09: report once).
 */

/** The options of `installProcessErrorHandlers`. */
export interface ProcessErrorHandlerOptions {
  /** How long an uncaught exception waits for the reporter's `flush()` before the exit; 2000 ms by default. */
  readonly flushTimeoutMs?: number;

  /** Ends the process after an uncaught exception; `process.exit` by default. */
  readonly exit?: (code: number) => void;
}
