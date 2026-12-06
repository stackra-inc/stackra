/**
 * Stackra file contract:
 * Purpose: `jobWakeUp`, the body of the Cloudflare Queues message the `cloudflare_queues` queue driver publishes for a
 *          job: only what `consumeJobBatch` reads before it claims the row (the id, queue, key, status, attempts, due
 *          time and lease that `QUEUED_JOB_MESSAGE_SCHEMA` checks, and the scope whose isolation the claim runs in).
 * Boundary: pure. The row in `queue.jobs` is the truth and `claim` answers the job from it, so the message never carries
 *           the job's input, chain, origin, idempotency key, last error or throttle: a large input never meets Queues'
 *           message cap (a job that runs on the engine target runs on Workers too), and the input, which may hold
 *           personal data, stays in the tenant's own row behind row-level security instead of being copied into
 *           Cloudflare Queues' storage. Internal to this package.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4: a message is a wake-up for its row); ADR 0148 (decisions 1 and 3); ADR
 *                     0239 (2026-11-07 amendment, gap C: tenant-owned job rows).
 */
import type { QueuedJob } from "#contracts/types/queued-job.type";

/**
 * The wake-up message body of `job`.
 *
 * @example
 * jobWakeUp(job); // { id, queue, key, status, attempts, runAt, lease, scope? }, never `input`
 */
export function jobWakeUp(
  job: QueuedJob,
): Pick<QueuedJob, "id" | "queue" | "key" | "status" | "attempts" | "runAt" | "lease" | "scope"> {
  const { id, queue, key, status, attempts, runAt, lease, scope } = job;
  return Object.freeze({
    id,
    queue,
    key,
    status,
    attempts,
    runAt,
    lease,
    ...(scope === undefined ? {} : { scope }),
  });
}
