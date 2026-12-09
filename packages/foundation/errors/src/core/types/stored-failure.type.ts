/**
 * Stackra file contract:
 * Purpose: `StoredFailure`, what a store row keeps of a failed attempt (an outbox message, a job, a workflow step):
 *          a machine code and a message safe to keep and show.
 * Boundary: a type only, plain data. `failureOf` makes it; it never holds an unknown error's own text.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (refusals are answers, faults are reported); ADR 0148 (2026-12-09 amendment, STA-3965).
 */

/** A failure as a store row keeps it. */
export interface StoredFailure {
  /** The refusal's code, else `internal`. */
  readonly code: string;

  /** The refusal's message, else `internal`, with the reporter's event id when one is known. */
  readonly message: string;
}
