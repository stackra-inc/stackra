/**
 * Stackra file contract:
 * Purpose: `WorkerCronHandler`, what the Workers service runtime calls when a Cron Trigger fires: the scheduler's
 *          dispatch (@stackra/scheduler/worker `dispatchScheduled`) or the outbox relay pass
 *          (@stackra/outbox/worker `relayOutbox`), chosen per cron expression by the generated entry.
 * Boundary: a type only. The container is the invocation's request container.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4).
 */
import type { Container } from "@stackra/container";

import type { WorkerInvocation } from "#worker/types/worker-invocation.type";
import type { WorkerScheduledController } from "#worker/types/worker-scheduled-controller.type";

/** Runs one Cron Trigger firing. */
export type WorkerCronHandler = (
  controller: WorkerScheduledController,
  container: Container,
  invocation: WorkerInvocation,
) => Promise<void>;
