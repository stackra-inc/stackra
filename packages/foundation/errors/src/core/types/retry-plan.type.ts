/**
 * Stackra file contract:
 * Purpose: `RetryPlan`, the retry budget `retryDecision` reads: how many attempts a unit of work gets in all and
 *          whether a unit that failed for good is kept as a dead letter.
 * Boundary: a type only, plain data. A queue's job plan maps to it as `retries + 1` attempts; the outbox as its
 *           configured attempts; a Workers queue message, whose budget is the queue's `max_retries`, as `Infinity`.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decision 1; 2026-12-09 amendment, STA-3965).
 */

/** A retry budget. */
export interface RetryPlan {
  /** Every attempt the unit gets, the first included; at least 1. `Infinity` leaves the limit to the transport. */
  readonly maxAttempts: number;

  /** Whether a unit that failed for good is kept as a dead letter (`true` when absent) or dropped. */
  readonly deadLetter?: boolean;
}
