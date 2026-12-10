/**
 * Stackra file contract:
 * Purpose: `QueueService`, how a job enters the queue and how a dead letter leaves it: `push` stores one run of an
 *          action on its declared queue (skipped while a unique job of the same scope waits or runs), `chain` queues
 *          runs that follow each other, `batch` queues a group whose `progress` it reads, `deadLetters` lists the jobs
 *          that failed for good, and `redrive` queues one of them again.
 * Boundary: a platform service over the `QueueDriver` port and the `Clock`; it runs nothing (the worker does). The
 *           callers are the `JobDispatcher` driver behind `ctx.dispatch`, a transport that received a queued call
 *           (`Prefer: respond-async`, sent by @stackra/clients' `queue(...)`), and the scheduler. A unique job is
 *           unique per scope: the scope's id, else the scope the caller acts in, else platform-wide. A `scope` is
 *           platform-written (ADR 0098), so every entry point refuses one that is not shaped like a `ScopeRef`
 *           (`ScopeNotPlatformWrittenError`), as does one outside the running call's own scope; whether the node exists is
 *           checked when the job runs. A job pushed with no `causedBy` takes the correlation id of the running work
 *           (the request, message or firing that queued it), and one with no `traceparent` the running span's
 *           `traceparent` and `tracestate` (`currentMessageTrace`), so its run joins that id and that trace.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decisions 1 and 2: unique jobs, batches, chains, priority, the dead-letter queue with
 *                     replay); ADR 0305 (rule 28);
 *                     ADR 0260 (decision 4: queued calls); ADR 0098; ADR 0327 and ADR 0323 (`ScopeRef`); ADR 0147
 *                     (amendment of 2026-12-09: one correlation id).
 */
import type { Action, CallInput } from "@stackra/actions";
import type { ContextStorage } from "@stackra/actions/contracts";
import { Service } from "@stackra/container";
import type { AnyClass } from "@stackra/container";
import { currentMessageTrace } from "@stackra/contracts";
import type { Clock, PublicId } from "@stackra/contracts";

import type { JobBatch, QueuedJob, QueueDriver } from "#contracts/index";
import { assertPlatformScope } from "#core/functions/assert-platform-scope.function";
import { callerScopeOf } from "#core/functions/caller-scope-of.function";
import { buildJob } from "#core/functions/build-job.function";
import { mintJobId } from "#core/functions/mint-job-id.function";
import { readJob } from "#core/functions/read-job.function";
import type { JobLink } from "#core/types/job-link.type";
import type { JobPlan } from "#core/types/job-plan.type";
import type { PushOptions } from "#core/types/push-options.type";

/**
 * `options` with the running work's correlation id as `causedBy` when the caller named no cause, and the running
 * span's `traceparent` and `tracestate` when the caller named none (`currentMessageTrace`), so the job's attempts
 * continue the trace of the request, message or firing that queued it (ADR 0147 amendment of 2026-12-09 (b)).
 */
function caused(options: PushOptions): PushOptions {
  const { traceparent, tracestate, correlationId } = currentMessageTrace();
  const causedBy = options.causedBy ?? correlationId;
  const trace = options.traceparent ?? traceparent;
  const state = options.traceparent === undefined ? tracestate : options.tracestate;
  return {
    ...options,
    ...(causedBy === undefined ? {} : { causedBy }),
    ...(trace === undefined ? {} : { traceparent: trace }),
    ...(state === undefined ? {} : { tracestate: state }),
  };
}

/**
 * Queues jobs and redrives dead letters.
 *
 * @example
 * await queue.push(ExpireUnpaidOrdersAction, { batchSize: 100 }, { scope });
 * for (const job of await queue.deadLetters(Queues.Delivery)) await queue.redrive(job.id);
 */
export class QueueService extends Service {
  /** Where jobs are stored. */
  private readonly driver: QueueDriver;

  /** Reads when a job is due. */
  private readonly clock: Clock;

  /** The running call's context, which holds a queued scope to the caller's own; none: no such check. */
  private readonly calls: ContextStorage | undefined;

  /**
   * @param driver - the job store.
   * @param clock - the time a job is queued at and redriven at.
   * @param calls - where the running call's scope is read, when a pipeline is bound.
   */
  constructor(driver: QueueDriver, clock: Clock, calls?: ContextStorage) {
    super();
    this.driver = driver;
    this.clock = clock;
    this.calls = calls;
  }

  /**
   * Stores one run of `type` with `input`, due now.
   *
   * @returns the job's id, or `undefined` when a unique job of the same scope already waits or runs.
   * @throws TypeError when `type` is not an action, or declares no `job` option and `options.origin` is absent.
   * @throws ScopeNotPlatformWrittenError when `options.scope` is not shaped like a platform `ScopeRef`.
   */
  async push<C extends AnyClass<Action>>(
    type: C,
    input: CallInput<InstanceType<C>>,
    options: PushOptions = {},
  ): Promise<PublicId<"job"> | undefined> {
    const plan = this.planOf({ type, input }, options);
    this.checkOptions(options);
    const job = buildJob(plan, input, caused(options), this.clock.now());
    return (await this.driver.push(job)) ? job.id : undefined;
  }

  /**
   * Queues `links` to run one after another: the first now, each next one once the one before it is done, all with
   * the same `options`. A link that fails for good stops the chain; its dead letter keeps the rest, so a redrive
   * resumes it.
   *
   * @returns the first job's id, or `undefined` when a unique job of the same scope already waits or runs.
   * @throws TypeError when `links` is empty, or a link's type is not an action or needs an origin it lacks.
   */
  async chain(
    links: readonly JobLink[],
    options: PushOptions = {},
  ): Promise<PublicId<"job"> | undefined> {
    const [first, ...rest] = links;
    if (first === undefined) throw new TypeError("A job chain needs at least one link");
    const plan = this.planOf(first, options);
    const chain = rest.map((link) => ({ key: this.planOf(link, options).key, input: link.input }));
    this.checkOptions(options);
    const job = buildJob(plan, first.input, caused(options), this.clock.now(), { chain });
    return (await this.driver.push(job)) ? job.id : undefined;
  }

  /**
   * Queues `links` as one batch whose progress `progress` reads. A link skipped because a unique job of the same
   * scope already waits or runs counts as done at once, so the batch still finishes.
   *
   * @returns the batch id and the id of each queued job, in order (`undefined` for a skipped one).
   * @throws TypeError when `links` is empty, or a link's type is not an action or needs an origin it lacks.
   */
  async batch(
    links: readonly JobLink[],
    options: PushOptions = {},
  ): Promise<{ readonly id: string; readonly jobs: readonly (PublicId<"job"> | undefined)[] }> {
    if (links.length === 0) throw new TypeError("A job batch needs at least one job");
    const planned = links.map((link) => ({ link, plan: this.planOf(link, options) }));
    this.checkOptions(options);
    const id = `jbt_${mintJobId().slice("job_".length)}`;
    await this.driver.openBatch({ id, total: links.length, done: 0, failed: 0 });
    const now = this.clock.now();
    const jobs: (PublicId<"job"> | undefined)[] = [];
    for (const { link, plan } of planned) {
      const job = buildJob(plan, link.input, caused(options), now, { batchId: id });
      if (await this.driver.push(job)) jobs.push(job.id);
      else {
        jobs.push(undefined);
        await this.driver.settleBatch(id, false);
      }
    }
    return Object.freeze({ id, jobs: Object.freeze(jobs) });
  }

  /** The progress of batch `id`: its total, done and failed counts; `undefined` when no such batch is stored. */
  progress(id: string): Promise<JobBatch | undefined> {
    return this.driver.batch(id);
  }

  /**
   * Up to `limit` dead-lettered jobs of `queue` (of every queue when absent) the caller's isolation reads (its own
   * tenant's and the platform's), in the order they were queued; the operator's `queue:failed` reads every tenant's.
   */
  deadLetters(queue?: string, limit = 100): Promise<readonly QueuedJob[]> {
    return this.driver.deadLetters(queue, limit);
  }

  /**
   * Queues dead job `id` again, due now, with all its attempts.
   *
   * @returns `false` when it is not dead or not the caller's to change, or a unique job of the same scope waits or
   *          runs.
   */
  redrive(id: PublicId<"job">): Promise<boolean> {
    return this.driver.redrive(id, this.clock.now());
  }

  /**
   * The plan of `link`.
   *
   * @throws TypeError when it is not an action, or declares no `job` option and `options.origin` is absent.
   */
  private planOf(link: JobLink, options: PushOptions): JobPlan {
    const plan = readJob(link.type);
    if (!plan.declared && options.origin === undefined)
      throw new TypeError(
        `${link.type.name} declares no job option, so a queued call of it needs the caller as origin`,
      );
    return plan;
  }

  /**
   * Checks `options`: the scope is shaped like a `ScopeRef` and inside the running call's own scope, and the priority a
   * whole number.
   *
   * @throws ScopeNotPlatformWrittenError when `options.scope` is not shaped like a platform `ScopeRef`.
   * @throws RangeError when the priority is not a whole number.
   */
  private checkOptions(options: PushOptions): void {
    assertPlatformScope(options.scope, callerScopeOf(this.calls));
    if (options.priority !== undefined && !Number.isInteger(options.priority))
      throw new RangeError(`priority is a whole number, got ${options.priority}`);
  }
}
