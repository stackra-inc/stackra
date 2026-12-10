/**
 * Stackra file contract:
 * Purpose: `AnalyticsDrops`, how many deliveries `AnalyticsClient` has lost so far and why, so a host can report them
 *          as a metric or a health detail instead of losing them silently.
 * Boundary: a type only; counts since the client was made. A refusal of consent is not a loss and is not counted.
 * Runtime: isomorphic
 * Governing contract: ADR 0298 (decision 5); ADR 0147 (amendment 2026-12-09, STA-3957: dropped events are counted).
 */

/** The deliveries lost so far, by reason. */
export interface AnalyticsDrops {
  /** Captured while the visitor had not answered, with the pre-consent queue full (`queueLimit`). */
  readonly queueFull: number;

  /** Past a destination's buffer bound (`bufferLimit`), on capture, on a retry or on restoring an earlier launch's. */
  readonly bufferFull: number;

  /** Retried `retryAttempts` times and still undelivered, at a destination with no offline queue. */
  readonly undelivered: number;
}
