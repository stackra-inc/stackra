/**
 * Stackra file contract:
 * Purpose: `CronTriggerTask`, one named piece of minute work a Cron Trigger firing runs beside the scheduler (the outbox
 *          relay pass, the workflow runner's tick), handed to `dispatchScheduled` by the generated entry under the name
 *          the plan's `tasks` lists.
 * Boundary: a type only. The scheduler names no task's package: @stackra/outbox and @stackra/workflow depend on this
 *           package, so the entry binds `relay` to @stackra/outbox/worker `relayOutbox` and `workflows` to
 *           @stackra/workflow `tickWorkflows` and the scheduler only calls them, in the plan's order.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4).
 */
import type { Container } from "@stackra/container";

/**
 * Runs one named task of a firing in `container` (the invocation's request container) at `at`, the firing's scheduled
 * time; what it resolves with is ignored.
 *
 * @example
 * const tasks = { relay: (container) => relayOutbox(container) } satisfies Readonly<Record<string, CronTriggerTask>>;
 */
export type CronTriggerTask = (container: Container, at: Date) => Promise<unknown>;
