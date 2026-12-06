/**
 * Stackra file contract:
 * Purpose: `consumeJobBatch`, the `queue()` consumer of a job queue (`queue.<name>`) on Workers: revives each message's
 *          `QueuedJob` (its `runAt` back to a `Date`), runs it exactly as the engine target's
 *          `QueueWorkerService.process` does (claim, the action in the job owner's isolation, retry with backoff, dead
 *          letter after the last attempt, batch settlement), then acks it; a job delivered before its `runAt`
 *          (`JobNotDueError`) is retried with the remaining delay.
 * Boundary: one message's failure never fails the batch: each message is settled alone, and a throw outside a job's
 *           own run (a body that is not a job) is reported and acked so a poison message cannot loop. The job runner
 *           is shared with `QueueWorkerService` (lane `queue` moves its body to a worker-safe module without changing
 *           its behaviour on the engine target). Structurally a `WorkerQueueHandler` of @stackra/app/worker.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0148 (decisions 1 and 2).
 */
import type { Container } from "@stackra/container";

import type { QueuesMessageBatch } from "#worker/types/queues-message-batch.type";

/**
 * Runs and settles every job of `batch` in `container` (the invocation's request container).
 *
 * @throws Error always, until lane `queue` (STA-3397) fills it.
 * @example
 * // .stackra/entry/worker.ts
 * queues: { "queue.notes": consumeJobBatch }
 */
export function consumeJobBatch(_batch: QueuesMessageBatch, _container: Container): Promise<void> {
  throw new Error("not implemented in contract: consumeJobBatch (STA-3397, lane queue)");
}
