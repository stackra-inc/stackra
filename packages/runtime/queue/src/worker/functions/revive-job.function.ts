/**
 * Stackra file contract:
 * Purpose: `reviveJob`, the `QueuedJob` of a Cloudflare Queues job message: the broker message `{ id, body }` read
 *          through `QUEUED_JOB_MESSAGE_SCHEMA`, its `runAt` revived from ISO 8601 to a `Date` (as the engine target's
 *          generated `jobOf` does), every other field kept as it came. The `cloudflare_queues` driver sends a wake-up
 *          (`jobWakeUp`: no input), so the job answered here is enough to claim the row, and the claim answers the
 *          whole job from it.
 * Boundary: pure. A message that is not a job throws, so `consumeJobBatch` can report and acknowledge it as poison
 *           instead of retrying it forever. Internal to this package.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0148 (decisions 1 and 3); ADR 0160 (read through zod).
 */
import type { QueuedJob } from "#contracts/types/queued-job.type";
import { QUEUED_JOB_MESSAGE_SCHEMA } from "#worker/constants/queued-job-message-schema.constant";

/**
 * The job a message carries.
 *
 * @throws ZodError when `body` is not a job message.
 * @example
 * const job = reviveJob(message.body); // job.runAt is a Date
 */
export function reviveJob(body: unknown): QueuedJob {
  return Object.freeze(QUEUED_JOB_MESSAGE_SCHEMA.parse(body).body) as unknown as QueuedJob;
}
