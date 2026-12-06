/**
 * Stackra file contract:
 * Purpose: `publishDueJobs`, the minute sweep of the `cloudflare_queues` queue driver on Workers: publishes again every
 *          job left overdue by `queue.cloudflareQueues.sweepAfter` (a waiting job whose message was lost, or a running
 *          one whose consumer died and whose message Queues dead-lettered), up to `sweepLimit` per firing, so no job is
 *          stranded in `queue.jobs` without a message. Run from the minute Cron Trigger beside `relayOutbox`.
 * Boundary: one bounded pass. Each overdue job is reserved across owners through `queue.reserve_job` (ids and owners
 *           only, `FOR UPDATE SKIP LOCKED`, so overlapping firings never take the same job), then made due now with
 *           the reservation's attempt given back and published in its owner's isolation (`inJobOwner`); a job that
 *           does not load in its owner fails the pass (`JobClaimNotLoadedError`), never skipped. Answers how many jobs
 *           it published; `0` when the bound queue driver is not `cloudflare_queues` (nothing to sweep). Each one is
 *           logged as a warning (`queue.job_swept`), since a sweep means a message went missing. Structurally the body
 *           of a `WorkerCronHandler` of @stackra/app/worker.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4: the minute Cron Trigger); ADR 0148 (decisions 1 and 3); ADR 0239
 *                     (2026-11-07 amendment, gaps A and C).
 */
import { CallIsolation } from "@stackra/actions/contracts";
import type { Container } from "@stackra/container";
import { Clock, Logger } from "@stackra/contracts";

import { QueueConfig } from "#config/queue.config";
import { QueueDriver } from "#contracts/ports/queue-driver.port";
import { QUEUE_LOG_EVENTS } from "#core/constants/queue-log-events.constant";
import { inJobOwner } from "#core/functions/in-job-owner.function";
import { CloudflareQueuesQueueDriver } from "#worker/drivers/cloudflare-queues-queue.driver";

/**
 * Publishes the overdue jobs once.
 *
 * @throws a store's or the broker's error, or `JobClaimNotLoadedError`/`JobRowIsolationMissingError` for a reserved
 *         job that cannot load in its owner; the jobs published before it stay published.
 * @example
 * // .stackra/entry/worker.ts
 * crons: { "* * * * *": async (_controller, container) => { await relayOutbox(container); await publishDueJobs(container); } }
 */
export async function publishDueJobs(container: Container): Promise<number> {
  const driver = container.get(QueueDriver);
  if (!(driver instanceof CloudflareQueuesQueueDriver)) return 0;
  const { sweepLimit } = container.get(QueueConfig).cloudflareQueues;
  const isolation = container.has(CallIsolation) ? container.get(CallIsolation) : undefined;
  const logger = container.has(Logger) ? container.get(Logger) : undefined;
  const now = container.get(Clock).now();
  let published = 0;
  while (published < sweepLimit) {
    const claim = await driver.reserveOverdue(now);
    if (claim === undefined) break;
    await inJobOwner(isolation, claim.ownerId, claim.id, () => driver.republish(claim.id, now));
    logger?.warn(QUEUE_LOG_EVENTS.jobSwept, { jobId: claim.id });
    published += 1;
  }
  return published;
}
