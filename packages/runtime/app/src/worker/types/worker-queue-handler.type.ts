/**
 * Stackra file contract:
 * Purpose: `WorkerQueueHandler`, what the Workers service runtime calls for a batch of one queue: the job consumer of
 *          @stackra/queue/worker (`consumeJobBatch`) or the event consumer of @stackra/outbox/worker
 *          (`consumeEventBatch`), chosen per queue by the generated entry.
 * Boundary: a type only. The container is the invocation's request container. A handler settles each message itself
 *           (ack or retry); a throw retries the messages it did not settle.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0511 (outbox delivery).
 */
import type { Container } from "@stackra/container";

import type { WorkerInvocation } from "#worker/types/worker-invocation.type";
import type { WorkerMessageBatch } from "#worker/types/worker-message-batch.type";

/** Consumes one batch. */
export type WorkerQueueHandler = (
  batch: WorkerMessageBatch,
  container: Container,
  invocation: WorkerInvocation,
) => Promise<void>;
