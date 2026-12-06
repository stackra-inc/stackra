/**
 * Stackra file contract:
 * Purpose: `JobRunnerContext`, what `runClaimedJob` runs one attempt of a job with: the job store, the clock, the
 *          resolver (a booted container or a testing app) and the action pipeline over it, and how a follow-up push
 *          opens a transaction of its own. The engine target's `QueueWorkerService` and the Workers target's
 *          `consumeJobBatch` each build one, so both run a job through the same code (ADR 0542 decision 4).
 * Boundary: a type only. The transaction seam is a function, so the runner never imports `@stackra/database`: the host
 *           that has a `Database` passes `requiresNew` work through it, and one without passes the work inline.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4: one job runner on both targets); ADR 0148 (decisions 1, 2 and 3); ADR 0239
 *                     (2026-11-07 amendment, gaps A and C: a chain link is queued in its own transaction in the owner).
 */
import type { ActionPipeline, Resolver } from "@stackra/actions";
import type { Clock } from "@stackra/contracts";

import type { QueueDriver } from "#contracts/ports/queue-driver.port";

/** The dependencies of one job attempt. */
export interface JobRunnerContext {
  /** Where the job is stored and its outcome recorded. */
  readonly driver: QueueDriver;

  /** Reads "now" for a follow-up job's `runAt`. */
  readonly clock: Clock;

  /** The container the action, the isolation, the stores and the logger are resolved from. */
  readonly resolver: Resolver;

  /** The pipeline each attempt runs through, over `resolver`. */
  readonly pipeline: ActionPipeline;

  /**
   * Runs `work` in a transaction of its own (`requiresNew`) when the host binds a database, else inline: the next link
   * of a chain is queued this way, so it never joins (or takes the tenant of) a running transaction.
   */
  readonly inNewTransaction: <T>(work: () => Promise<T>) => Promise<T>;

  /**
   * Wraps the running attempt, when given: the engine's `work` loop passes its heartbeat's `during` here, so a job
   * longer than the heartbeat's period keeps beating (ADR 0184 decision 4). Absent, the attempt runs as it is, which is
   * what `process`, `drain` and the Workers target's `consumeJobBatch` do.
   */
  readonly during?: <T>(work: () => Promise<T>) => Promise<T>;
}
