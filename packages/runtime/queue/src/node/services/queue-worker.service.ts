/**
 * Stackra file contract:
 * Purpose: `QueueWorkerService`, the runtime of a job: it reserves due jobs, runs each attempt through the action
 *          pipeline as the job's actor inside the job's scope session (and with it as the call's scope, so the handler
 *          reads `ctx.scope`) with its timeout and its attempt (`ctx.attempt`: the number, and whether no retry
 *          follows), then removes the job, retries it after its backoff, dead-letters it
 *          (and calls the action's `onDeadLetter` method once), or drops it.
 * Boundary: a platform service over the `QueueDriver` port and the `Clock`; `connect(container)` gives it the
 *           container whose pipeline runs the actions (the runtime and the testing module call it, as they call
 *           `EventBus.connect`). A job of an action with a `job` option runs as a `job` actor when the action lists
 *           `ActorKind.Job`, else as the `system` actor, on behalf of the caller that queued it; a queued call of any
 *           other action runs as its caller. A refusal that is not retryable ends the job at once; any other error, a
 *           timeout included, is retried while attempts remain. A store that cannot record an attempt's outcome (the
 *           remove, the retry, the release, the dead letter) fails the drain or the delivery and the job stays
 *           reserved until its lease lapses; it is never counted as the job's own failure (ADR 0182 decision 4). A job whose key this process does not know is
 *           dead-lettered at once. Every attempt carries an Idempotency-Key (the queued call's, else one derived from
 *           the job when a store is bound), so an attempt that ran but was not recorded replays instead of running
 *           twice. The timeout aborts the attempt's signal; code that ignores the signal keeps running unobserved.
 *           A throttle counts in the bound `RateLimitStore` (bucket `queue.throttle:<key>`); a throttled job with no
 *           store bound fails its attempt rather than run unthrottled.
 *           With a `CallIsolation` bound (ADR 0495) the pipeline isolates each attempt as the job's actor in its scope,
 *           and the `onDeadLetter` hook runs in it too (a job stored with no actor runs as a platform call); with none
 *           bound a job with a scope is refused (`JobIsolationMissingError`, dead-lettered at once, since nothing could
 *           set its tenant) and a job with none runs as a platform call.
 *           Jobs are tenant-owned (ADR 0239 amendment, gaps A and C): a reservation claims a job's id and owner across
 *           owners, and the job is loaded, settled (removed, retried, released or dead-lettered) in that owner's
 *           isolation (`inJobOwner`); the next link of its chain is queued in a transaction of its own (`requiresNew`,
 *           with a `Database` bound) in that owner, so it takes the owner's tenant. A claimed job that does not load,
 *           or an owned one with no isolation bound, fails the reservation (`JobClaimNotLoadedError`,
 *           `JobRowIsolationMissingError`): it is never skipped, and runs again once its lease lapses. A job a broker
 *           delivered has no claimed row: its row work (a dead letter kept in the store) runs in its own scope's
 *           isolation, so it takes that scope's tenant. The attempt and its record are `runClaimedJob` (core), the
 *           one runner the Workers target's `consumeJobBatch` shares (ADR 0542 decision 4); this service keeps the
 *           reservation loop and binds the follow-up transaction to the `Database` when one is bound. Each pass of a
 *           `work` loop that reached its store, a job run or none due, beats the `queue-<queue>` heartbeat through the
 *           bound `HeartbeatService` (ADR 0184 decision 4), without waiting for it, and while a loop's attempt runs it
 *           keeps beating every `minInterval` (`HeartbeatService.during`, passed to the runner as `during`), so a job
 *           longer than the heartbeat's period does not page; the attempt's timeout bounds those beats. A loop whose
 *           store failed does not beat. `process` and `drain` never beat: a delivery or a drain is not a loop that a
 *           quiet queue would stop.
 * Runtime: node
 * Governing contract: ADR 0495 (decision 2 and the note of 2026-11-01); ADR 0148 (decisions 1, 2 and 3); ADR 0182
 *                     (decision 4: fault injection, STA-2841); ADR 0305
 *                     (rules 28 and 30); ADR 0138 (as amended: the pipeline); ADR 0136 (decision 3: jobs derive their
 *                     Idempotency-Keys); ADR 0260 (decision 4); ADR 0327 (decisions 6 and 9: the call's scope, the
 *                     scope session); ADR 0239 (2026-11-07 amendment, gaps A and C); ADR 0542 (decision 4); ADR 0184
 *                     (decision 4: heartbeats).
 */
import { ActionPipeline } from "@stackra/actions";
import type { Resolver } from "@stackra/actions";
import { CallIsolation } from "@stackra/actions/contracts";
import { Service } from "@stackra/container";
import { Duration, Logger } from "@stackra/contracts";
import type { Clock } from "@stackra/contracts";
import { reportOnce } from "@stackra/errors";
import { ErrorReporter } from "@stackra/errors/contracts";
import { Database } from "@stackra/database";

import type { QueueDriver, QueuedJob } from "#contracts/index";
import { JOB_DEFAULTS } from "#core/constants/job-defaults.constant";
import { QUEUE_LOG_EVENTS } from "#core/constants/queue-log-events.constant";
import { JobClaimNotLoadedError } from "#core/errors/job-claim-not-loaded.error";
import { heartbeatName } from "#core/functions/heartbeat-name.function";
import { inJobOwner } from "#core/functions/in-job-owner.function";
import { runClaimedJob } from "#core/functions/run-claimed-job.function";
import { HeartbeatService } from "#core/services/heartbeat.service";
import type { JobRun } from "#core/types/job-run.type";
import type { JobRunnerContext } from "#core/types/job-runner-context.type";

/** The connected container and the pipeline over it. */
interface Connection {
  readonly resolver: Resolver;
  readonly pipeline: ActionPipeline;
}

/**
 * Reserves and runs queued jobs through the action pipeline.
 *
 * @example
 * worker.connect(container);
 * await worker.work(Queues.Maintenance, { concurrency: 4, signal: shutdown.signal });
 */
export class QueueWorkerService extends Service {
  /** Where jobs are stored. */
  private readonly driver: QueueDriver;

  /** Reads "now" for a reservation and a retry. */
  private readonly clock: Clock;

  /** Set by `connect`. */
  private connection: Connection | undefined;

  /**
   * @param driver - the job store.
   * @param clock - the time source of reservations and retries.
   */
  constructor(driver: QueueDriver, clock: Clock) {
    super();
    this.driver = driver;
    this.clock = clock;
  }

  /** Runs jobs on the pipeline of `resolver` (a booted container or a testing app); a later call replaces it. */
  connect(resolver: Resolver): void {
    this.connection = { resolver, pipeline: new ActionPipeline(resolver) };
  }

  /**
   * Runs one attempt of `job`, which the caller reserved or a broker delivered (the driver's `claim` marks a delivered
   * job running), and records how it ended.
   *
   * @throws Error before `connect`; a driver's error when the outcome cannot be recorded; `JobNotDueError` from the
   *         `broker` driver for a job delivered before its `runAt`, so the broker delivers it again.
   */
  async process(job: QueuedJob): Promise<JobRun> {
    const now = this.clock.now();
    const claimed = await this.driver.claim(job, now);
    return runClaimedJob(this.context(), claimed, now, undefined);
  }

  /**
   * Reserves and runs the due jobs of `queue` (of every queue when absent), one at a time, until none is due.
   *
   * @param at - the instant to drain at instead of the clock's, so a test runs a retry without waiting for it.
   * @returns every attempt made, in order.
   * @throws Error before `connect`; a driver's error; `JobClaimNotLoadedError` or `JobRowIsolationMissingError` for a
   *         reserved job that cannot load in its owner.
   */
  async drain(queue?: string, at?: Date): Promise<readonly JobRun[]> {
    this.connected();
    const runs: JobRun[] = [];
    for (;;) {
      const run = await this.next(queue, at ?? this.clock.now());
      if (run === undefined) return runs;
      runs.push(run);
    }
  }

  /**
   * Works `queue` with `concurrency` loops (one when absent) until `signal` aborts: each reserves the next due job and
   * runs it, and waits a second when none is due. A store that fails is logged and retried after the same pause, and
   * the first failure of a run of failed polls is reported once (ADR 0232 amendment of 2026-12-09). Each
   * pass that reached the store beats the `queue-<queue>` heartbeat when a `HeartbeatService` is bound, and so does a
   * running attempt every `minInterval` until it settles.
   *
   * @throws Error before `connect`.
   * @throws RangeError when `concurrency` is not a whole number from 1.
   */
  async work(
    queue: string,
    options: { readonly signal: AbortSignal; readonly concurrency?: number },
  ): Promise<void> {
    const concurrency = options.concurrency ?? 1;
    if (!Number.isInteger(concurrency) || concurrency < 1)
      throw new RangeError(`concurrency is a whole number from 1, got ${concurrency}`);
    this.connected();
    await Promise.all(Array.from({ length: concurrency }, () => this.loop(queue, options.signal)));
  }

  /** One worker loop. */
  private async loop(queue: string, signal: AbortSignal): Promise<void> {
    const heartbeat = heartbeatName(`queue-${queue}`);
    // a run of failed ticks or polls, kept on an object so each iteration reads what the last one wrote
    const streak = { failing: false };
    while (!signal.aborted) {
      try {
        const run = await this.next(queue, this.clock.now(), heartbeat);
        streak.failing = false;
        this.beat(heartbeat);
        if (run === undefined) await this.pause(signal);
      } catch (error) {
        this.logger()?.error(QUEUE_LOG_EVENTS.workerFailed, { queue, cause: error });
        // an outage is one report, not one a poll: the first failure of a run of failed polls (STA-3953)
        if (!streak.failing) reportOnce(this.reporter(), error);
        streak.failing = true;
        await this.pause(signal);
      }
    }
  }

  /** Resolves after the poll interval, or at once when `signal` aborts. */
  private pause(signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      if (signal.aborted) {
        resolve();
        return;
      }
      const done = () => {
        clearTimeout(timer);
        signal.removeEventListener("abort", done);
        resolve();
      };
      const timer = setTimeout(done, Duration.toMilliseconds(JOB_DEFAULTS.pollInterval));
      signal.addEventListener("abort", done, { once: true });
    });
  }

  /**
   * Reserves the next due job of `queue` at `now`, loads it in its owner and runs one attempt; `undefined` when none is
   * due. With `heartbeat` (a `work` loop's) the attempt beats it while it runs.
   *
   * @throws JobClaimNotLoadedError when the reserved job does not load in its owner.
   * @throws JobRowIsolationMissingError when it has an owner and no `CallIsolation` is bound.
   */
  private async next(
    queue: string | undefined,
    now: Date,
    heartbeat?: string,
  ): Promise<JobRun | undefined> {
    const claim = await this.driver.reserve(queue, now);
    if (claim === undefined) return undefined;
    const job = await inJobOwner(this.isolation(), claim.ownerId, claim.id, () =>
      this.driver.load(claim.id),
    );
    if (job === undefined) throw JobClaimNotLoadedError.create({ id: claim.id });
    return runClaimedJob(this.context(heartbeat), job, now, claim);
  }

  /** The runner's dependencies over the connected container; with `heartbeat` the attempt beats it while it runs. */
  private context(heartbeat?: string): JobRunnerContext {
    const { resolver, pipeline } = this.connected();
    return {
      driver: this.driver,
      clock: this.clock,
      resolver,
      pipeline,
      // A tenant insert from a no-tenant session: its own transaction, so no running transaction's tenant is replaced.
      inNewTransaction: (work) =>
        resolver.has(Database)
          ? resolver.get(Database).transaction(work, { requiresNew: true })
          : work(),
      ...(heartbeat !== undefined && resolver.has(HeartbeatService)
        ? { during: (work) => resolver.get(HeartbeatService).during(heartbeat, work) }
        : {}),
    };
  }

  /** The bound `CallIsolation`, if any. */
  private isolation(): CallIsolation | undefined {
    const { resolver } = this.connected();
    return resolver.has(CallIsolation) ? resolver.get(CallIsolation) : undefined;
  }

  /** Beats heartbeat `name` through the bound `HeartbeatService`, without waiting: a beat never throws. */
  private beat(name: string): void {
    const resolver = this.connection?.resolver;
    if (resolver?.has(HeartbeatService) === true) void resolver.get(HeartbeatService).beat(name);
  }

  /** The bound logger, when there is one. */
  private logger(): Logger | undefined {
    const resolver = this.connection?.resolver;
    return resolver?.has(Logger) === true ? resolver.get(Logger) : undefined;
  }

  /** The bound error reporter, when there is one. */
  private reporter(): ErrorReporter | undefined {
    const resolver = this.connection?.resolver;
    return resolver?.has(ErrorReporter) === true ? resolver.get(ErrorReporter) : undefined;
  }

  /**
   * The connection.
   *
   * @throws Error before `connect`.
   */
  private connected(): Connection {
    if (this.connection === undefined)
      throw new Error("QueueWorkerService is not connected: call worker.connect(container) first");
    return this.connection;
  }
}
