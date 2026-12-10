/**
 * Stackra file contract:
 * Purpose: `JOB_ROW_SCHEMA`, the zod schema of one row of `queue.jobs` as `JOB_TABLE.columns` reads it: every result row
 *          of a Postgres-backed queue driver is read through it before it becomes a `QueuedJob` (`jobOfRow`).
 * Boundary: a schema only; shared by the engine target's `postgres` driver and the Workers target's `cloudflare_queues`
 *           driver (ADR 0542 decision 4). `run_at` is coerced, since a driver may hand back a string or a `Date`.
 *           Internal to this package.
 * Runtime: isomorphic
 * Governing contract: ADR 0160 (raw SQL is parameterised and typed with zod); ADR 0148 (decisions 1 and 3); ADR 0542
 *                     (decision 4).
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { JobStatus } from "#contracts/enums/job-status.enum";

/** One row of `queue.jobs`. */
export const JOB_ROW_SCHEMA = z.object({
  id: z.string().startsWith("job_"),
  queue: z.string(),
  job_key: z.string(),
  input: z.unknown(),
  origin: z.record(z.string(), z.unknown()).nullable(),
  scope_id: z.string().nullable(),
  scope_path: z.string().nullable(),
  idempotency_key: z.string().nullable(),
  unique_key: z.string().nullable(),
  caused_by: z.string().nullable(),
  status: z.enum(Enum.values(JobStatus) as [JobStatus, ...JobStatus[]]),
  attempts: z.number().int(),
  run_at: z.coerce.date(),
  lease: z.string(),
  last_error: z.object({ code: z.string(), message: z.string() }).nullable(),
  priority: z.number().int(),
  scope_concurrency: z.number().int().nullable(),
  throttle: z.object({ perMinute: z.number().int(), key: z.string() }).nullable(),
  batch_id: z.string().nullable(),
  chain: z.array(z.object({ key: z.string(), input: z.unknown() })).nullable(),
  // the trace context the job's attempts continue (queue.0004_add_job_trace_context)
  traceparent: z.string().nullable(),
  tracestate: z.string().nullable(),
});
