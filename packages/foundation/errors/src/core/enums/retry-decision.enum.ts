/**
 * Stackra file contract:
 * Purpose: `RetryDecision`, what background delivery does with a failed attempt: try it again, keep it as a dead
 *          letter for a redrive, or drop it (logged) when its owner keeps no dead letter.
 * Boundary: an `Enum.of` value plus the type of the same name; `retryDecision` is the one function that picks one.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decision 1: retries and the dead-letter queue; 2026-12-09 amendment, STA-3965); ADR
 *                     0294 (decision 16).
 */
import { Enum } from "@stackra/contracts";

/** The three ends of a failed attempt. */
export const RetryDecision = Enum.of({
  /** Another attempt may succeed and one is left: run it again after the backoff. */
  Retry: "retry",
  /** It failed for good and its owner keeps dead letters: keep it for a redrive. */
  DeadLetter: "dead_letter",
  /** It failed for good and its owner keeps no dead letter: remove it and log the failure. */
  Drop: "drop",
});

/** One of the decisions above. */
export type RetryDecision = Enum.Value<typeof RetryDecision>;
