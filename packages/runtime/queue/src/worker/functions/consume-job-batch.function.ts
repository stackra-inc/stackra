/**
 * Stackra file contract:
 * Purpose: `consumeJobBatch`, the `queue()` consumer of a job queue (`queue.<name>`) on Workers: revives each message's
 *          `QueuedJob` (its `runAt` back to a `Date`), claims its row in the job's own scope's isolation, runs it with
 *          `runClaimedJob`, the same runner the engine target's `QueueWorkerService.process` uses (the action in the
 *          job owner's isolation, retry with backoff, dead letter after the last attempt, batch settlement, the next
 *          link of a chain), then acknowledges it.
 * Boundary: one message's failure never fails the batch: messages run one after another, each settled alone.
 *           A job not due yet (`job_not_due`: a delay, a backoff, another delivery's live lease, a row not committed
 *           yet) is retried with the time remaining; a settled one (`job_settled`: done, dead, rescheduled, never
 *           committed) is acknowledged; a body that is not a job is logged and acknowledged so a poison message
 *           cannot loop. Any other throw (the store or the broker failing while the outcome is recorded) is logged
 *           and retried after the job backoff by the message's delivery attempts, so the queue's `max_retries` and
 *           dead letter queue (Runway settings) bound it; a refusal that is not retryable (the shared
 *           `retryDecision` of @stackra/errors, STA-3965) is logged and acknowledged at once. A scoped job with no `CallIsolation` bound is refused
 *           (`JobIsolationMissingError`) before its row is touched: without its tenant it would read no row. The
 *           follow-up transaction of a chain is the bound `Database`'s `requiresNew` one. Structurally a
 *           `WorkerQueueHandler` of @stackra/app/worker.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0148 (decisions 1 and 2); ADR 0495 (decision 2); ADR 0239 (2026-11-07
 *                     amendment, gaps A and C).
 */
import { ActionPipeline } from "@stackra/actions";
import { CallIsolation } from "@stackra/actions/contracts";
import type { Container } from "@stackra/container";
import { Clock, Logger } from "@stackra/contracts";
import { Database } from "@stackra/database";
import { RetryDecision, retryDecision } from "@stackra/errors";

import { QueueDriver } from "#contracts/ports/queue-driver.port";
import type { QueuedJob } from "#contracts/types/queued-job.type";
import { QUEUE_LOG_EVENTS } from "#core/constants/queue-log-events.constant";
import { JobIsolationMissingError } from "#core/errors/job-isolation-missing.error";
import { JobNotDueError } from "#core/errors/job-not-due.error";
import { JobSettledError } from "#core/errors/job-settled.error";
import { inDeliveredJobOwner } from "#core/functions/in-delivered-job-owner.function";
import { runClaimedJob } from "#core/functions/run-claimed-job.function";
import type { JobRunnerContext } from "#core/types/job-runner-context.type";
import { deliveryDelay } from "#worker/functions/delivery-delay.function";
import { reviveJob } from "#worker/functions/revive-job.function";
import type { QueuesMessageBatch } from "#worker/types/queues-message-batch.type";

/** One message of a batch. */
type Message = QueuesMessageBatch["messages"][number];

/** A delivery's retry budget: the queue's `max_retries` and dead letter queue (Runway settings) bound it. */
const WORKERS_QUEUE_PLAN = Object.freeze({ maxAttempts: Number.POSITIVE_INFINITY });

/**
 * Runs and settles every job of `batch` in `container` (the invocation's request container).
 *
 * @throws Error only when `container` binds no `QueueDriver` or `Clock` (a wiring fault, before any message).
 * @example
 * // .stackra/entry/worker.ts
 * queues: { "example-queue-notes": consumeJobBatch }
 */
export async function consumeJobBatch(
  batch: QueuesMessageBatch,
  container: Container,
): Promise<void> {
  const context: JobRunnerContext = {
    driver: container.get(QueueDriver),
    clock: container.get(Clock),
    resolver: container,
    pipeline: new ActionPipeline(container),
    // A tenant insert from a no-tenant session: its own transaction, so no running transaction's tenant is replaced.
    inNewTransaction: (work) =>
      container.has(Database)
        ? container.get(Database).transaction(work, { requiresNew: true })
        : work(),
  };
  const logger = container.has(Logger) ? container.get(Logger) : undefined;
  for (const message of batch.messages) await consume(context, logger, batch.queue, message);
}

/** Runs and settles one message; never throws. */
async function consume(
  context: JobRunnerContext,
  logger: Logger | undefined,
  queue: string,
  message: Message,
): Promise<void> {
  let job: QueuedJob;
  try {
    job = reviveJob(message.body);
  } catch (error) {
    logger?.error(QUEUE_LOG_EVENTS.messagePoisoned, { queue, messageId: message.id, cause: error });
    message.ack();
    return;
  }
  const now = context.clock.now();
  try {
    if (job.scope !== undefined && !context.resolver.has(CallIsolation))
      throw JobIsolationMissingError.create({ key: job.key });
    const claimed = await inDeliveredJobOwner(context.resolver, job, () =>
      context.driver.claim(job, now),
    );
    await runClaimedJob(context, claimed, now, undefined);
    message.ack();
  } catch (error) {
    if (error instanceof JobSettledError) {
      message.ack();
      return;
    }
    if (error instanceof JobNotDueError) {
      message.retry({ delaySeconds: deliveryDelay({ until: error.runAt }, now) });
      return;
    }
    // The queue's `max_retries` bounds the attempts; a refusal that is not retryable is acked at once (STA-3965).
    // A scoped job with no isolation bound is a wiring fault its row never saw: only a redeploy fixes it, so Queues
    // keeps retrying it (bounded by `max_retries`) rather than acking a job whose row would wait unseen.
    const decision =
      error instanceof JobIsolationMissingError
        ? RetryDecision.Retry
        : retryDecision(error, message.attempts, WORKERS_QUEUE_PLAN);
    logger?.error(QUEUE_LOG_EVENTS.deliveryFailed, {
      queue,
      messageId: message.id,
      jobId: job.id,
      key: job.key,
      attempts: message.attempts,
      decision,
      cause: error,
    });
    if (decision === RetryDecision.Retry)
      message.retry({ delaySeconds: deliveryDelay({ attempts: message.attempts }, now) });
    else message.ack();
  }
}
