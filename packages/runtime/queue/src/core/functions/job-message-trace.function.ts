/**
 * Stackra file contract:
 * Purpose: `jobMessageTrace(job)`, the `MessageTrace` of a queued job as its broker message carries it at the top: the
 *          job's `traceparent` and `tracestate`, and its `causedBy` as the correlation id. Every driver that hands a job
 *          to a broker spreads it onto the `BrokerMessage`, so the generated consumer continues the job's trace before
 *          it parses the body (and a wake-up message, which carries no `causedBy`, still names it).
 * Boundary: pure; only the fields the job holds are written, never an empty one. Internal to this package.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment of 2026-12-09 (b): trace context across every async hop); ADR 0148 (decision
 *                     3); STA-3951.
 */
import type { MessageTrace } from "@stackra/contracts";

import type { QueuedJob } from "#contracts/types/queued-job.type";

/**
 * The trace fields of `job`'s broker message.
 *
 * @example
 * await broker.publish(`queue.${job.queue}`, { id: job.id, body: job, ...jobMessageTrace(job) });
 */
export function jobMessageTrace(job: QueuedJob): MessageTrace {
  const { traceparent, tracestate, causedBy } = job;
  return Object.freeze({
    ...(traceparent === undefined ? {} : { traceparent }),
    ...(tracestate === undefined ? {} : { tracestate }),
    ...(causedBy === undefined ? {} : { correlationId: causedBy }),
  });
}
