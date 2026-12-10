/**
 * Stackra file contract:
 * Purpose: `jobOfRow`, the `QueuedJob` of one row of `queue.jobs` read through `JOB_ROW_SCHEMA`: absent columns
 *          (NULLs, a zero priority) become absent fields, so a job reads back as it was pushed.
 * Boundary: pure; shared by the engine target's `postgres` driver and the Workers target's `cloudflare_queues` driver
 *           (ADR 0542 decision 4). Internal to this package.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decisions 1, 2 and 3); ADR 0160; ADR 0542 (decision 4).
 */
import type { Actor, Duration, PublicId } from "@stackra/contracts";
import type { z } from "zod";

import type { ChainedJob } from "#contracts/types/chained-job.type";
import type { JobThrottle } from "#contracts/types/job-throttle.type";
import type { QueuedJob } from "#contracts/types/queued-job.type";
import type { JOB_ROW_SCHEMA } from "#core/constants/job-row-schema.constant";

/**
 * The job of one row.
 *
 * @example
 * const job = jobOfRow(JOB_ROW_SCHEMA.parse(row));
 */
export function jobOfRow(row: z.infer<typeof JOB_ROW_SCHEMA>): QueuedJob {
  return Object.freeze({
    id: row.id as PublicId<"job">,
    queue: row.queue,
    key: row.job_key,
    input: row.input,
    ...(row.origin === null ? {} : { origin: row.origin as unknown as Actor }),
    ...(row.scope_id === null || row.scope_path === null
      ? {}
      : { scope: { id: row.scope_id as PublicId<"scp">, path: row.scope_path } }),
    ...(row.idempotency_key === null ? {} : { idempotencyKey: row.idempotency_key }),
    ...(row.unique_key === null ? {} : { uniqueKey: row.unique_key }),
    ...(row.caused_by === null ? {} : { causedBy: row.caused_by }),
    status: row.status,
    attempts: row.attempts,
    runAt: row.run_at,
    lease: row.lease as Duration,
    ...(row.last_error === null ? {} : { lastError: row.last_error }),
    ...(row.priority === 0 ? {} : { priority: row.priority }),
    ...(row.scope_concurrency === null ? {} : { scopeConcurrency: row.scope_concurrency }),
    ...(row.throttle === null ? {} : { throttle: row.throttle as JobThrottle }),
    ...(row.batch_id === null ? {} : { batchId: row.batch_id }),
    ...(row.chain === null ? {} : { chain: row.chain as readonly ChainedJob[] }),
    ...(row.traceparent === null ? {} : { traceparent: row.traceparent }),
    ...(row.tracestate === null ? {} : { tracestate: row.tracestate }),
  });
}
