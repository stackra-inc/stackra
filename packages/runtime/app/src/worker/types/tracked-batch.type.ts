/**
 * Stackra file contract:
 * Purpose: `TrackedBatch`, what `trackedBatch` gives back: the batch to hand a queue handler, which records what the
 *          handler settled, and the per-message settlement of what it left after a failure.
 * Boundary: a type only.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0148 (2026-12-09 amendment, STA-3965).
 */
import type { WorkerMessageBatch } from "#worker/types/worker-message-batch.type";

/** A batch that records what its handler settled, and settles the rest after a failure. */
export interface TrackedBatch {
  /** The batch to hand the handler. */
  readonly batch: WorkerMessageBatch;

  /** Settles every message the handler left, as the shared `retryDecision` rules for `error`. */
  readonly settleFailed: (error: unknown) => void;
}
