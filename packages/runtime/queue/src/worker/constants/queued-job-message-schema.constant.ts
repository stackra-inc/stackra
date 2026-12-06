/**
 * Stackra file contract:
 * Purpose: `QUEUED_JOB_MESSAGE_SCHEMA`, the zod schema a job message from Cloudflare Queues is read through before it
 *          runs: the broker message `{ id, body }` whose body is a job's wake-up as JSON (`jobWakeUp`: the fields of a
 *          `QueuedJob` the consumer reads before its claim, `runAt` an ISO string revived to a `Date`, as the engine
 *          target's generated `jobOf` does); the claim answers the whole job from its row.
 * Boundary: a schema only; it checks what the runner reads (id, queue, key, status, attempts, `runAt`, lease) and keeps
 *           the other job fields as they came, so a job pushed with a later field still runs. A message that fails it
 *           is a poison message: `consumeJobBatch` reports and acknowledges it instead of retrying it forever.
 *           Internal to this package.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0148 (decisions 1 and 3); ADR 0160 (read through zod).
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { JobStatus } from "#contracts/enums/job-status.enum";

/** One job message. */
export const QUEUED_JOB_MESSAGE_SCHEMA = z.object({
  id: z.string().min(1),
  body: z.looseObject({
    id: z.string().startsWith("job_"),
    queue: z.string().min(1),
    key: z.string().min(1),
    status: z.enum(Enum.values(JobStatus) as [JobStatus, ...JobStatus[]]),
    attempts: z.number().int().min(0),
    runAt: z.iso.datetime({ offset: true }).transform((text) => new Date(text)),
    lease: z.string().min(1),
  }),
});
