/**
 * Stackra file contract:
 * Purpose: `trackedBatch`, the per-message settlement of a Workers queue batch whose handler (or boot) failed: it hands
 *          the handler a batch that records which messages the handler acked or retried itself, and after a throw
 *          settles each message it left as the shared `retryDecision` rules: retried when the error is retryable or
 *          unknown, acknowledged at once when it is a refusal that is not retryable, so a refusal that no retry changes
 *          is never redelivered until the queue's `max_retries` (STA-3965).
 * Boundary: the queue's own `max_retries` and dead letter queue (Runway settings) bound the retries, so the plan has no
 *           attempt limit of its own. A message the handler settled is never settled again. `retryAll` and `ackAll`
 *           on the tracked batch mark every message settled. It never throws.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0148 (decision 1; 2026-12-09 amendment, STA-3965).
 */
import { RetryDecision, retryDecision } from "@stackra/errors";

import type { TrackedBatch } from "#worker/types/tracked-batch.type";
import type { WorkerMessage } from "#worker/types/worker-message.type";
import type { WorkerMessageBatch } from "#worker/types/worker-message-batch.type";

/** A Workers queue message's retry budget: the queue's `max_retries` bounds it. */
const WORKERS_QUEUE_PLAN = Object.freeze({ maxAttempts: Number.POSITIVE_INFINITY });

/**
 * Tracks what the handler of `batch` settles.
 *
 * @example
 * const tracked = trackedBatch(batch);
 * try {
 *   await handler(tracked.batch, container, invocation);
 * } catch (error) {
 *   reporter.report(error);
 *   tracked.settleFailed(error);
 * }
 */
export function trackedBatch(batch: WorkerMessageBatch): TrackedBatch {
  const settled = new Set<WorkerMessage>();
  const messages = batch.messages.map((message): WorkerMessage => ({
    id: message.id,
    timestamp: message.timestamp,
    body: message.body,
    attempts: message.attempts,
    ack: () => {
      settled.add(message);
      message.ack();
    },
    retry: (options) => {
      settled.add(message);
      message.retry(options);
    },
  }));
  const all = (): void => {
    for (const message of batch.messages) settled.add(message);
  };
  return {
    batch: {
      queue: batch.queue,
      messages,
      ackAll: () => {
        all();
        batch.ackAll();
      },
      retryAll: (options) => {
        all();
        batch.retryAll(options);
      },
    },
    settleFailed: (error) => {
      for (const message of batch.messages) {
        if (settled.has(message)) continue;
        settled.add(message);
        if (retryDecision(error, message.attempts, WORKERS_QUEUE_PLAN) === RetryDecision.Retry)
          message.retry();
        else message.ack();
      }
    },
  };
}
