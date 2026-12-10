/**
 * Stackra file contract:
 * Purpose: `runClaimedJob`, one attempt of a job already claimed for this worker (reserved from the store, or delivered
 *          by a broker and marked running by the driver's `claim`), and the record of how it ended: the action runs
 *          through the pipeline as the job's actor inside the job's scope with its timeout and attempt (`ctx.attempt`),
 *          then the job is removed, retried after its backoff, released by its throttle, dead-lettered (the action's
 *          `onDeadLetter` method called once) or dropped, its batch settled and the next link of its chain queued.
 *          The body of the engine target's `QueueWorkerService` run, moved here unchanged so the Workers target's
 *          `consumeJobBatch` runs a job through the same code (ADR 0542 decision 4).
 * Boundary: isomorphic: it reads its dependencies from a `JobRunnerContext` and never imports `@stackra/database` (the
 *           host passes the follow-up transaction as a function). A job of an action with a `job` option runs as a
 *           `job` actor when the action lists `ActorKind.Job`, else as the `system` actor, on behalf of the caller that
 *           queued it; a queued call of any other action runs as its caller. A refusal that is not retryable ends the
 *           job at once; any other error, a timeout included, is retried while attempts remain. A store that cannot
 *           record an attempt's outcome (the remove, the retry, the release, the dead letter) fails the drain or the
 *           delivery and the job stays reserved until its lease lapses; it is never counted as the job's own failure
 *           (ADR 0182 decision 4). An attempt that fails with anything but a refusal is reported once
 *           (`ErrorReporter`, when bound; ADR 0232 amendment of 2026-12-09). A job whose key this process does not know is dead-lettered at once. Every attempt carries an Idempotency-Key (the queued
 *           call's, else one derived from the job when a store is bound), so an attempt that ran but was not recorded
 *           replays instead of running twice. The timeout aborts the attempt's signal; code that ignores the signal
 *           keeps running unobserved. A throttle counts in the bound `RateLimitStore` (bucket `queue.throttle:<key>`);
 *           a throttled job with no store bound fails its attempt rather than run unthrottled. With a `CallIsolation`
 *           bound the pipeline isolates each attempt as the job's actor in its scope, and the `onDeadLetter` hook runs
 *           in it too; with none bound a job with a scope is refused (`JobIsolationMissingError`, dead-lettered at
 *           once) and a job with none runs as a platform call. Row work runs in the job's owner: the claimed owner of
 *           a reserved job (`inJobOwner`), or the tenant of a delivered job's own scope (`inDeliveredJobOwner`).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4); ADR 0182 (decision 4: fault injection, STA-2841); ADR 0495 (decision 2 and the note of 2026-11-01); ADR 0148 (decisions 1,
 *                     2 and 3); ADR 0305 (rules 28 and 30); ADR 0138 (as amended: the pipeline); ADR 0136 (decision 3:
 *                     jobs derive their Idempotency-Keys); ADR 0260 (decision 4); ADR 0327 (decisions 6 and 9); ADR 0239
 *                     (2026-11-07 amendment, gaps A and C).
 */
import type { Action } from "@stackra/actions";
import {
  CallIsolation,
  IdempotencyStore,
  RateLimitStore,
  UnitOfWork,
} from "@stackra/actions/contracts";
import type { AnyClass } from "@stackra/container";
import { actingScopeId, backoffDelay, Duration, Logger } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";
import { isRefusal, reportOnce } from "@stackra/errors";
import { ErrorReporter } from "@stackra/errors/contracts";

import type { JobClaim } from "#contracts/types/job-claim.type";
import type { JobError } from "#contracts/types/job-error.type";
import type { QueuedJob } from "#contracts/types/queued-job.type";
import { JOB_BACKOFF } from "#core/constants/job-backoff.constant";
import { JOB_DEFAULTS } from "#core/constants/job-defaults.constant";
import { JOB_TYPES } from "#core/constants/job-types.constant";
import { QUEUE_LOG_EVENTS } from "#core/constants/queue-log-events.constant";
import { JobOutcome } from "#core/enums/job-outcome.enum";
import { JobIsolationMissingError } from "#core/errors/job-isolation-missing.error";
import { JobTimedOutError } from "#core/errors/job-timed-out.error";
import { UnknownJobError } from "#core/errors/unknown-job.error";
import { buildJob } from "#core/functions/build-job.function";
import { inDeliveredJobOwner } from "#core/functions/in-delivered-job-owner.function";
import { inJobOwner } from "#core/functions/in-job-owner.function";
import { readJob } from "#core/functions/read-job.function";
import type { JobPlan } from "#core/types/job-plan.type";
import type { JobRun } from "#core/types/job-run.type";
import type { JobRunnerContext } from "#core/types/job-runner-context.type";

/** Runs row work of one job in its owner. */
type InOwner = <T>(work: () => Promise<T>) => Promise<T>;

/**
 * Runs one attempt of `job` at `now` and records how it ended. `claim` is the reservation a store handed out; it is
 * `undefined` for a job a broker delivered, whose row work then runs in its own scope's isolation.
 *
 * @throws a driver's error when the outcome cannot be recorded (the attempt's own failure is recorded, never thrown).
 * @example
 * const run = await runClaimedJob(context, await driver.claim(job, now), now, undefined);
 */
export async function runClaimedJob(
  context: JobRunnerContext,
  job: QueuedJob,
  now: Date,
  claim: JobClaim | undefined,
): Promise<JobRun> {
  const { driver, resolver } = context;
  const inOwner: InOwner = (work) =>
    claim === undefined
      ? inDeliveredJobOwner(resolver, job, work)
      : inJobOwner(isolationOf(context), claim.ownerId, claim.id, work);
  const found = resolve(job);
  if ("error" in found) {
    await inOwner(() => driver.deadLetter(job.id, failureOf(found.error)));
    await settle(context, job, true);
    return Object.freeze({ job, outcome: JobOutcome.DeadLettered, error: found.error });
  }
  const { type, plan } = found;
  let output: unknown;
  let retryAt: Date | undefined;
  try {
    retryAt = await throttled(context, job, now);
    // With a `CallIsolation` bound the pipeline isolates the attempt itself (the job's actor and scope), and commits
    // once, so no outer scope session wraps it: one would hold the commit past the call's after-commit work.
    // `during` wraps the running attempt when the host gives one (the engine's work loop beats its heartbeat with it).
    const during = context.during ?? (<T>(work: () => Promise<T>) => work());
    if (retryAt === undefined)
      output = await during(() =>
        resolver.has(CallIsolation)
          ? attempt(context, type, plan, job)
          : unisolated(job, () => attempt(context, type, plan, job)),
      );
  } catch (error) {
    return failed(context, type, plan, job, now, error, inOwner);
  }
  // Recording the outcome is the store's work, not the attempt's: a store that fails here fails the drain, and the
  // job stays reserved until its lease lapses, so the next attempt replays the result under the same key. It is never
  // counted as the job's failure, which would retry, dead-letter or compensate work that succeeded (ADR 0182 d4).
  if (retryAt !== undefined) {
    const at = retryAt;
    await inOwner(() => driver.release(job.id, at));
    return Object.freeze({ job, outcome: JobOutcome.Throttled, retryAt: at });
  }
  await inOwner(() => driver.remove(job.id));
  await followUp(context, job, inOwner);
  return Object.freeze({ job, outcome: JobOutcome.Done, output });
}

/** The bound `CallIsolation`, if any. */
function isolationOf(context: JobRunnerContext): CallIsolation | undefined {
  return context.resolver.has(CallIsolation) ? context.resolver.get(CallIsolation) : undefined;
}

/**
 * When `job` has a throttle and its bucket has no token free at `now`: the instant the next one is; else takes one.
 *
 * @throws TypeError when the job has a throttle and no `RateLimitStore` is bound.
 */
async function throttled(
  context: JobRunnerContext,
  job: QueuedJob,
  now: Date,
): Promise<Date | undefined> {
  const { throttle } = job;
  if (throttle === undefined) return undefined;
  const { resolver } = context;
  if (!resolver.has(RateLimitStore))
    throw new TypeError(
      `Job ${job.key} is throttled by "${throttle.key}" but no RateLimitStore is bound`,
    );
  const decision = await resolver
    .get(RateLimitStore)
    .take(
      `queue.throttle:${throttle.key}`,
      { capacity: throttle.perMinute, tokensPerSecond: throttle.perMinute / 60 },
      now,
    );
  return decision.allowed
    ? undefined
    : new Date(now.getTime() + Math.max(1, decision.retryAfterMs));
}

/**
 * After `job` is done: queues the next link of its chain in a transaction of its own in the job's owner, so the link
 * takes that owner's tenant, or counts it done in its batch at the chain's end.
 */
async function followUp(
  context: JobRunnerContext,
  job: QueuedJob,
  inOwner: InOwner,
): Promise<void> {
  const [link, ...rest] = job.chain ?? [];
  if (link === undefined) {
    await settle(context, job, false);
    return;
  }
  const type = JOB_TYPES.byKey.get(link.key);
  // A key this process does not know is queued on the job's queue, where its worker dead-letters it as unknown.
  const plan =
    type === undefined
      ? {
          key: link.key,
          queue: job.queue,
          unique: false,
          timeout: JOB_DEFAULTS.timeout,
          priority: 0,
        }
      : readJob(type);
  const { origin, scope, causedBy } = job;
  const next = buildJob(
    plan,
    link.input,
    {
      ...(origin === undefined ? {} : { origin }),
      ...(scope === undefined ? {} : { scope }),
      ...(causedBy === undefined ? {} : { causedBy }),
    },
    context.clock.now(),
    { ...(job.batchId === undefined ? {} : { batchId: job.batchId }), chain: rest },
  );
  // A tenant insert from a no-tenant session: its own transaction, so no running transaction's tenant is replaced.
  await context.inNewTransaction(() => inOwner(() => context.driver.push(next)));
}

/** Counts `job` in its batch, as failed for good when `forGood`. */
async function settle(context: JobRunnerContext, job: QueuedJob, forGood: boolean): Promise<void> {
  if (job.batchId !== undefined) await context.driver.settleBatch(job.batchId, forGood);
}

/** The action class and plan of `job`, or why there is none. */
function resolve(
  job: QueuedJob,
): { readonly type: AnyClass<Action>; readonly plan: JobPlan } | { readonly error: unknown } {
  const type = JOB_TYPES.byKey.get(job.key);
  if (type === undefined) return { error: UnknownJobError.create({ key: job.key }) };
  try {
    return { type, plan: readJob(type) };
  } catch (error) {
    return { error };
  }
}

/** One attempt through the pipeline, refused with `JobTimedOutError` when it runs past the plan's timeout. */
async function attempt(
  context: JobRunnerContext,
  type: AnyClass<Action>,
  plan: JobPlan,
  job: QueuedJob,
): Promise<unknown> {
  const { resolver, pipeline } = context;
  const idempotencyKey =
    job.idempotencyKey ?? (resolver.has(IdempotencyStore) ? `job:${job.id}` : undefined);
  const controller = new AbortController();
  const call = pipeline.execute(type, job.input as never, {
    actor: actorOf(plan, job),
    ...(job.scope === undefined ? {} : { scope: job.scope }),
    ...(idempotencyKey === undefined ? {} : { idempotencyKey }),
    abortSignal: controller.signal,
    // the attempt counts this one; past the plan's retries a failure dead-letters the job
    attempt: { number: job.attempts, last: job.attempts > plan.retries },
  });
  // A call that outlives its timeout settles unobserved.
  call.catch(() => undefined);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(JobTimedOutError.create({ timeout: plan.timeout }));
    }, Duration.toMilliseconds(plan.timeout));
  });
  try {
    return await Promise.race([call, expired]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Records a failed attempt: a retry while attempts remain, else the dead letter or the drop. An attempt that failed
 * with anything but a refusal is reported once here, the job's boundary (the attempt's error ends its journey: it is
 * recorded, not rethrown), so each failed attempt is one report and the consumer around it adds none (STA-3953).
 */
async function failed(
  context: JobRunnerContext,
  type: AnyClass<Action>,
  plan: JobPlan,
  job: QueuedJob,
  now: Date,
  error: unknown,
  inOwner: InOwner,
): Promise<JobRun> {
  const { driver } = context;
  if (!isRefusal(error)) reportOnce(reporterOf(context), error);
  const failure = failureOf(error);
  const retryable = !isRefusal(error) || error.retryable;
  if (retryable && job.attempts <= plan.retries) {
    const retryAt = new Date(
      now.getTime() + backoffDelay({ ...JOB_BACKOFF, backoff: plan.backoff }, job.attempts),
    );
    await inOwner(() => driver.retry(job.id, retryAt, failure));
    return Object.freeze({ job, outcome: JobOutcome.Retried, error, retryAt });
  }
  if (plan.deadLetter) {
    await inOwner(() => driver.deadLetter(job.id, failure));
    await settle(context, job, true);
    await afterDeadLetter(context, type, plan, job);
    return Object.freeze({ job, outcome: JobOutcome.DeadLettered, error });
  }
  await inOwner(() => driver.remove(job.id));
  await settle(context, job, true);
  loggerOf(context)?.error(QUEUE_LOG_EVENTS.jobDropped, {
    jobId: job.id,
    key: job.key,
    attempts: job.attempts,
    cause: error,
  });
  return Object.freeze({ job, outcome: JobOutcome.Dropped, error });
}

/** Calls the action's `onDeadLetter` method once with the job's input, in its scope and unit of work. */
async function afterDeadLetter(
  context: JobRunnerContext,
  type: AnyClass<Action>,
  plan: JobPlan,
  job: QueuedJob,
): Promise<void> {
  const name = plan.onDeadLetter;
  if (name === undefined) return;
  const { resolver } = context;
  try {
    const instance = resolver.get(type) as unknown as Readonly<
      Record<string, (input: unknown) => unknown>
    >;
    const hook = async () => {
      await instance[name]?.(job.input);
    };
    const unit = resolver.has(UnitOfWork) ? resolver.get(UnitOfWork) : undefined;
    const work = () => (unit === undefined ? hook() : unit.transaction(hook));
    await (resolver.has(CallIsolation)
      ? resolver.get(CallIsolation).run(actorOf(plan, job), job.scope, work, { readOnly: false })
      : unisolated(job, work));
  } catch (error) {
    loggerOf(context)?.error(QUEUE_LOG_EVENTS.deadLetterHookFailed, {
      jobId: job.id,
      key: job.key,
      cause: error,
    });
  }
}

/** The actor an attempt runs as. */
function actorOf(plan: JobPlan, job: QueuedJob): Actor {
  const { origin } = job;
  if (!plan.declared && origin !== undefined) return origin;
  const scopeId = origin === undefined ? undefined : actingScopeId(origin);
  return Object.freeze({
    kind: plan.actor,
    id: job.id,
    ...(scopeId === undefined ? {} : { scopeId }),
    ...(origin === undefined ? {} : { onBehalfOf: origin }),
  });
}

/**
 * Runs `work` as it is for a platform job; refuses a scoped one, since with no `CallIsolation` bound nothing sets its
 * tenant and a scope session alone would read zero rows of every tenant-owned table. The tenant rule lives in
 * `@stackra/tenancy`'s driver, so it is refused here rather than repeated.
 *
 * @throws JobIsolationMissingError when `job` has a scope.
 */
function unisolated<T>(job: QueuedJob, work: () => Promise<T>): Promise<T> {
  if (job.scope !== undefined)
    return Promise.reject(JobIsolationMissingError.create({ key: job.key }));
  return work();
}

/** What a stored job keeps of `error`. */
function failureOf(error: unknown): JobError {
  return {
    code: isRefusal(error) ? error.code : "internal",
    message: error instanceof Error ? error.message : String(error),
  };
}

/** The bound logger, when there is one. */
function loggerOf(context: JobRunnerContext): Logger | undefined {
  return context.resolver.has(Logger) ? context.resolver.get(Logger) : undefined;
}

/** The bound `ErrorReporter`, if any. */
function reporterOf(context: JobRunnerContext): ErrorReporter | undefined {
  return context.resolver.has(ErrorReporter) ? context.resolver.get(ErrorReporter) : undefined;
}
