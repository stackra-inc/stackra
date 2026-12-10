/**
 * Stackra file contract:
 * Purpose: the Cloudflare Queues driver of the `QueueDriver` port (`queue.driver: "cloudflare_queues"`): a pushed job
 *          is stored as a row of `queue.jobs` and published as a broker message to `queue.<name>` through the
 *          `BrokerPublisher` port (the `cloudflare_queues` publisher on Workers); Cloudflare Queues delivers it to
 *          `consumeJobBatch`, whose `claim` leases the row and runs it. The row is the truth: unique keys, retries,
 *          dead letters, redrives and batches (`queue.job_batches`) live in the same tables the engine target's
 *          `postgres` driver keeps, so `deadLetters`, `redrive`, the queue commands and the dashboards read them alike.
 * Boundary: no polling: `reserve` answers `undefined`, as the engine target's `broker` driver does; Queues delivers.
 *           A message is a wake-up for its row, never the truth (`jobWakeUp`: the id, queue, key, due time and scope,
 *           never the input, so a large input never meets Queues' message cap and personal data stays in the tenant's
 *           row): `claim` is one conditional update (the row waiting
 *           and due, or running with its lease lapsed, as `queue.reserve_job` picks), so a duplicate delivery never
 *           runs a job twice. A delivery that cannot claim is answered by the row: not due yet (a delay, a backoff,
 *           another delivery's live lease) refuses `job_not_due` with the time to come back; settled (done,
 *           dead-lettered, rescheduled later than this message, or never committed once `commitGrace` passed) refuses
 *           `job_settled` so the consumer acknowledges it. A row not visible yet (the push's transaction has not
 *           committed) is retried every few seconds within `commitGrace` of its due time; one that is not visible when
 *           its message arrives well before its due time (a capped delay, sent hours ago) is settled at once, since its
 *           push committed or rolled back long before. A job due later than Queues' 12-hour delay
 *           cap is published with the cap and published again when it arrives early ("a hop"), so any delay works.
 *           A retry or release publishes its message before it updates the row, so a failed publish leaves the
 *           running row to lapse and be swept, never a waiting row with no message. The minute sweep
 *           (`publishDueJobs`) publishes a job left overdue by `sweepAfter` again (a lost or dead-lettered message),
 *           reserving it across owners through `queue.reserve_job` and publishing it in its owner. Priority and scope
 *           concurrency are not applied by Queues (it delivers in its own order), so the `queue.priority`,
 *           `queue.fair-scopes` and `queue.scope-cap` conformance cases are skipped for this driver. Postgres is
 *           reached only through the `Database` port, which the Workers target binds to the `hyperdrive` driver: every
 *           statement but the cross-owner reservation runs in the caller's transaction and row-level-security scope,
 *           so a job is read or changed only in its owner's isolation (fail closed).
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0148 (decisions 1, 2 and 3); ADR 0266 (decision 5); ADR 0239
 *                     (2026-11-07 amendment, gaps A and C); ADR 0160 (raw SQL is parameterised and typed with zod).
 */
import { Driver } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import type { Clock, PublicId } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { z } from "zod";

import type { QueueConfig } from "#config/queue.config";
import { JobStatus } from "#contracts/enums/job-status.enum";
import type { BrokerPublisher } from "#contracts/ports/broker-publisher.port";
import { QueueDriver } from "#contracts/ports/queue-driver.port";
import type { JobBatch } from "#contracts/types/job-batch.type";
import type { JobClaim } from "#contracts/types/job-claim.type";
import type { JobError } from "#contracts/types/job-error.type";
import type { QueuedJob } from "#contracts/types/queued-job.type";
import { JOB_ROW_SCHEMA } from "#core/constants/job-row-schema.constant";
import { JOB_TABLE } from "#core/constants/job-table.constant";
import { JobClaimNotLoadedError } from "#core/errors/job-claim-not-loaded.error";
import { JobNotDueError } from "#core/errors/job-not-due.error";
import { JobSettledError } from "#core/errors/job-settled.error";
import { jobMessageTrace } from "#core/functions/job-message-trace.function";
import { jobOfRow } from "#core/functions/job-of-row.function";
import { PostgresQueueDriver } from "#node/drivers/postgres-queue.driver";
import { CLOUDFLARE_QUEUES_LIMITS } from "#worker/constants/cloudflare-queues-limits.constant";
import { jobWakeUp } from "#worker/functions/job-wake-up.function";

/** Rows of `queue.jobs`, read as `JOB_TABLE.columns`. */
const ROWS = z.array(JOB_ROW_SCHEMA);

/** The state of a row a delivery could not claim. */
const STATES = z.array(
  z.object({
    status: z.enum([JobStatus.Waiting, JobStatus.Running, JobStatus.Dead]),
    run_at: z.coerce.date(),
    locked_until: z.coerce.date().nullable(),
  }),
);

/**
 * Leases a delivered job's row: waiting and due, or running with its lease lapsed (the predicate of
 * `queue.reserve_job`, for one id), one more attempt, held for its lease; the row as `JOB_TABLE.columns` reads it.
 */
const CLAIM =
  `update ${JOB_TABLE.jobs} set status = 'running', attempts = attempts + 1, ` +
  "locked_until = ?::timestamptz + lease::interval, updated_at = now() " +
  "where id = ? and ((status = 'waiting' and run_at <= ?::timestamptz) " +
  "or (status = 'running' and locked_until <= ?::timestamptz)) " +
  `returning ${JOB_TABLE.columns}`;

/** Reads why a delivery could not claim its row. */
const STATE = `select status, run_at, locked_until from ${JOB_TABLE.jobs} where id = ?`;

/** Milliseconds of Queues' delay cap. */
const MAX_DELAY_MS = CLOUDFLARE_QUEUES_LIMITS.maxDelaySeconds * 1000;

/**
 * Queues jobs on Cloudflare Queues, keeping their rows in Postgres.
 *
 * @example
 * // runway.yaml, a Workers environment
 * config: { queue: { driver: cloudflare_queues, broker: { driver: cloudflare_queues } } }
 */
export class CloudflareQueuesQueueDriver extends Driver(QueueDriver) {
  /** Where a pushed job is published (`queue.<name>`). */
  protected readonly broker: BrokerPublisher;

  /** The service database holding the job rows, dead letters and batches. */
  protected readonly database: Database;

  /** The time source a delay is measured on. */
  protected readonly clock: Clock;

  /** The commit grace and the sweep (`queue.cloudflareQueues`). */
  protected readonly config: QueueConfig;

  /** The row store: the engine target's `postgres` driver over the same database. */
  private readonly store: PostgresQueueDriver;

  /**
   * @param broker - the broker publisher; config `queue.broker.driver` selects `cloudflare_queues` on Workers.
   * @param database - the service database (`hyperdrive` on Workers).
   * @param clock - the time source of `delaySeconds`.
   * @param config - `queue.cloudflareQueues`: the commit grace and the sweep.
   */
  constructor(broker: BrokerPublisher, database: Database, clock: Clock, config: QueueConfig) {
    super();
    this.broker = broker;
    this.database = database;
    this.clock = clock;
    this.config = config;
    this.store = new PostgresQueueDriver(database);
  }

  /**
   * Leases the row of a delivered `job` at `now` in the caller's isolation (the job's own scope's) and answers it
   * running with one more attempt.
   *
   * @throws JobNotDueError with the time to come back when the row is not due, leased by another delivery, or not
   *         visible yet within `commitGrace`.
   * @throws JobSettledError when the row is done, dead, rescheduled later than this message, or was never committed;
   *         also after a hop (a job due past Queues' delay cap is published again and this message ends).
   */
  override async claim(job: QueuedJob, now: Date): Promise<QueuedJob> {
    // raw-sql: a conditional lease of one row (the reservation predicate for one id), which the ORM cannot express
    const [row] = ROWS.parse(await this.database.em().execute(CLAIM, [now, job.id, now, now]));
    if (row !== undefined) return jobOfRow(row);
    return this.unclaimable(job, now);
  }

  /**
   * Stores `job` as waiting and publishes it to `queue.<queue>`, held by Queues until its `runAt` (at most 12 hours,
   * then hopped); `false`, publishing nothing, when a live job holds its `uniqueKey`.
   *
   * @throws a store's or the broker's error; in the caller's transaction the row then rolls back with it.
   */
  async push(job: QueuedJob): Promise<boolean> {
    if (!(await this.store.push(job))) return false;
    await this.publish(job, job.id, this.clock.now());
    return true;
  }

  /** No job, whatever the queue and time: Cloudflare Queues delivers each one to `consumeJobBatch`. */
  async reserve(_queue: string | undefined, _now: Date): Promise<JobClaim | undefined> {
    return undefined;
  }

  /**
   * Publishes job `id` again for `runAt`, then makes its row wait until then, keeping `error`.
   *
   * @throws TypeError when job `id` is not the caller's to read.
   */
  async retry(id: PublicId<"job">, runAt: Date, error: JobError): Promise<void> {
    await this.publishAgain(
      id,
      (job) => ({ ...job, runAt, lastError: error }),
      (job) => `${job.id}:${job.attempts}`,
    );
    await this.store.retry(id, runAt, error);
  }

  /**
   * Publishes running job `id` again for `runAt` with the attempt its claim took given back, then makes its row wait.
   *
   * @throws TypeError when job `id` is not the caller's to read.
   */
  async release(id: PublicId<"job">, runAt: Date): Promise<void> {
    await this.publishAgain(
      id,
      (job) => ({ ...job, runAt, attempts: Math.max(0, job.attempts - 1) }),
      () => `${id}:released:${runAt.getTime()}`,
    );
    await this.store.release(id, runAt);
  }

  /**
   * Makes dead job `id` wait again from `now` with its attempts reset and publishes it; `false` when it is not dead,
   * not the caller's to change, or a live job of any owner holds its unique key.
   */
  async redrive(id: PublicId<"job">, now: Date): Promise<boolean> {
    if (!(await this.store.redrive(id, now))) return false;
    const job = await this.store.load(id);
    // The row was just made to wait in this isolation, so it loads; a publish that fails leaves it for the sweep.
    if (job !== undefined) await this.publish(job, `${id}:redrive:${now.getTime()}`, now);
    return true;
  }

  // The row store's own reads and writes, which publish nothing: the rows are the truth on this target too.
  /** Reads batch `id` back from the store, as the caller's isolation sees it. */
  batch(id: string): Promise<JobBatch | undefined> {
    return this.store.batch(id);
  }

  /** Counts one settled job (`failed` or not) against batch `id`, in the store. */
  settleBatch(id: string, failed: boolean): Promise<JobBatch | undefined> {
    return this.store.settleBatch(id, failed);
  }

  /** Opens `batch` in the store: batches stay rows on the Workers target too, Queues has none. */
  openBatch(batch: JobBatch): Promise<void> {
    return this.store.openBatch(batch);
  }

  /** The redrive sweep's claim on dead rows of every owner, through the store's system function. */
  claimDead(options: Parameters<QueueDriver["claimDead"]>[0]): Promise<readonly JobClaim[]> {
    return this.store.claimDead(options);
  }

  /** The rows Cloudflare Queues gave up on (`dead`), at most `limit`, read as the caller's isolation sees them. */
  deadLetters(queue: string | undefined, limit: number): Promise<readonly QueuedJob[]> {
    return this.store.deadLetters(queue, limit);
  }

  /** Deletes job `id` from `queue.jobs`; a later delivery of it is settled. */
  remove(id: PublicId<"job">): Promise<void> {
    return this.store.remove(id);
  }

  /** Moves job `id` to the dead letters in `queue.jobs`, keeping `error`; nothing is published. */
  deadLetter(id: PublicId<"job">, error: JobError): Promise<void> {
    return this.store.deadLetter(id, error);
  }

  /** Job `id` from `queue.jobs`, as the caller's isolation reads it. */
  load(id: PublicId<"job">): Promise<QueuedJob | undefined> {
    return this.store.load(id);
  }

  /**
   * Reserves the next job left overdue at `now` across owners: a waiting job due `sweepAfter` ago, or a running one
   * whose lease lapsed that long ago (`queue.reserve_job`); its id and owner, which the sweep republishes in that
   * owner (`republish`). `undefined` when none is overdue.
   */
  reserveOverdue(now: Date): Promise<JobClaim | undefined> {
    const overdue = Duration.toMilliseconds(this.config.cloudflareQueues.sweepAfter);
    return this.store.reserve(undefined, new Date(now.getTime() - overdue));
  }

  /**
   * Makes reserved job `id` due at `now` with the attempt the reservation took given back, and publishes it, in the
   * caller's isolation (its owner's).
   *
   * @throws JobClaimNotLoadedError when the reserved job does not load in the caller's isolation: it is never skipped.
   */
  async republish(id: PublicId<"job">, now: Date): Promise<void> {
    const job = await this.store.load(id);
    if (job === undefined) throw JobClaimNotLoadedError.create({ id });
    await this.store.release(id, now);
    await this.publish(
      { ...job, status: JobStatus.Waiting, runAt: now, attempts: Math.max(0, job.attempts - 1) },
      `${job.id}:swept:${now.getTime()}`,
      now,
    );
  }

  /**
   * Answers why a delivery of `job` could not claim its row at `now`, as `claim` describes.
   *
   * @throws JobNotDueError or JobSettledError, always.
   */
  private async unclaimable(job: QueuedJob, now: Date): Promise<never> {
    // raw-sql: one parameterised read under the caller's row-level security
    const [state] = STATES.parse(await this.database.em().execute(STATE, [job.id]));
    if (state === undefined) {
      // Not visible: its push has not committed yet, or it ran and was removed, or its push rolled back.
      const grace = Duration.toMilliseconds(this.config.cloudflareQueues.commitGrace);
      const deadline = job.runAt.getTime() + grace;
      // Arrived well before its due time: only a delay capped at Queues' 12 hours does that, so the message was sent
      // hours ago and its push settled long since; waiting for the due time would retry every few seconds for hours.
      if (now.getTime() >= deadline || job.runAt.getTime() - now.getTime() > grace)
        throw JobSettledError.create({ id: job.id });
      const next = now.getTime() + CLOUDFLARE_QUEUES_LIMITS.notVisibleRetrySeconds * 1000;
      throw JobNotDueError.create({ runAt: new Date(Math.min(next, deadline)).toISOString() });
    }
    if (state.status === JobStatus.Dead) throw JobSettledError.create({ id: job.id });
    if (state.status === JobStatus.Running)
      throw JobNotDueError.create({ runAt: (state.locked_until ?? now).toISOString() });
    // Waiting. Rescheduled later than this message: its retry or release published a message of its own.
    if (state.run_at.getTime() > job.runAt.getTime()) throw JobSettledError.create({ id: job.id });
    if (state.run_at.getTime() - now.getTime() > MAX_DELAY_MS) {
      // Due past Queues' delay cap: hop with a fresh message (a retry would count against the queue's max_retries).
      await this.publish({ ...job, runAt: state.run_at }, `${job.id}:hop:${now.getTime()}`, now);
      throw JobSettledError.create({ id: job.id });
    }
    throw JobNotDueError.create({ runAt: state.run_at.toISOString() });
  }

  /**
   * Job `id` as the caller's isolation reads it.
   *
   * @throws TypeError when it is gone or another owner's.
   */
  private async loaded(id: PublicId<"job">): Promise<QueuedJob> {
    const job = await this.store.load(id);
    if (job === undefined)
      throw new TypeError(
        `Job ${id} is not in queue.jobs for this caller: claim it in its owner first`,
      );
    return job;
  }

  /**
   * Publishes job `id`, as the caller's isolation reads it, again as `change(job)` made waiting, under message id
   * `messageOf(job)`: what `retry` and `release` do before they update the row.
   *
   * @throws TypeError when job `id` is not the caller's to read.
   */
  private async publishAgain(
    id: PublicId<"job">,
    change: (job: QueuedJob) => QueuedJob,
    messageOf: (job: QueuedJob) => string,
  ): Promise<void> {
    const job = await this.loaded(id);
    await this.publish(
      { ...change(job), status: JobStatus.Waiting },
      messageOf(job),
      this.clock.now(),
    );
  }

  /**
   * Hands the wake-up of `job` (`jobWakeUp`: never its input) to its queue's topic under message id `messageId`, held
   * until its `runAt` (at most Queues' cap).
   */
  private publish(job: QueuedJob, messageId: string, now: Date): Promise<void> {
    const wait = Math.min(Math.max(0, job.runAt.getTime() - now.getTime()), MAX_DELAY_MS);
    return this.broker.publish(`queue.${job.queue}`, {
      id: messageId,
      body: jobWakeUp(job),
      ...(wait > 0 ? { delaySeconds: Math.ceil(wait / 1000) } : {}),
      // the wake-up never carries the job's fields, so its trace context rides at the top for the consumer
      ...jobMessageTrace(job),
    });
  }
}
