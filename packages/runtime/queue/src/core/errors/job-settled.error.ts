/**
 * Stackra file contract:
 * Purpose: `JobSettledError`, the refusal a delivered job meets when its row is already settled: the job ran and was
 *          removed, was dead-lettered, was rescheduled later than this delivery (its retry or release carries a message
 *          of its own), or was never committed (the push's transaction rolled back). The consumer acknowledges the
 *          message and runs nothing, so a duplicate or stale delivery of an at-least-once broker never runs a job twice.
 * Boundary: raised by the Workers target's `cloudflare_queues` driver's `claim` only; nothing runs and nothing is
 *           recorded. Kind `Conflict`, not retryable, code `job_settled`; the one detail is the job id, never the input.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4: Cloudflare Queues jobs); ADR 0148 (decisions 1 and 3); ADR 0140 (envelope
 *                     and kinds); ADR 0328 (built with `create`).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * A delivered job's row is already settled, so the delivery runs nothing.
 *
 * @example
 * throw JobSettledError.create({ id: job.id });
 */
export class JobSettledError extends Refusal({
  kind: ErrorKind.Conflict,
  retryable: false,
}) {
  /** The job id the delivery named. */
  id!: string;
}
