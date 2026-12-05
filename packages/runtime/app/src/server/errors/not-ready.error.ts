/**
 * Stackra file contract:
 * Purpose: `NotReadyError`, what the server `createApp` reports through the `ErrorReporter` when a fresh round of
 *          readiness checks finds a health indicator down: the names of the down indicators, so an operator reads in
 *          the logs which dependency failed. The public `GET /readyz` answer names none (`{"status":"not_ready"}`).
 * Boundary: a plain `Error`, not a refusal: no caller receives it; it is reported only when the set of down
 *           indicators changes (`readinessOf`), so an unchanged failure is reported once however often `/readyz` is
 *           called, and it is never thrown. It carries indicator names only, never an indicator's detail
 *           (a host, a connection string, an error text), as ADR 0184 keeps detail out of operational output.
 * Runtime: node
 * Governing contract: ADR 0232 (decision 8: report an unexpected error once); ADR 0184 (no detail in operational
 *                     output); registry gap R-27; STA-3274 (review MEDIUM-1: the names leave the public body).
 */

/**
 * One or more health indicators are down, so the server is not ready.
 *
 * @example
 * reporter.report(new NotReadyError(["database"])); // "not ready: database is down"
 */
export class NotReadyError extends Error {
  /** The names of the indicators that are down, in the order they are bound. */
  readonly down: readonly string[];

  /**
   * @param down - the names of the down indicators.
   */
  constructor(down: readonly string[]) {
    super(`not ready: ${down.join(", ")} ${down.length === 1 ? "is" : "are"} down`);
    this.name = "NotReadyError";
    this.down = down;
  }
}
