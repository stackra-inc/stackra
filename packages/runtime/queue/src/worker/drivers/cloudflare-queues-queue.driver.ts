/**
 * Stackra file contract:
 * Purpose: the Cloudflare Queues driver of the `QueueDriver` port (`queue.driver: "cloudflare_queues"`): a pushed job
 *          is published as a broker message to `queue.<name>` through the `BrokerPublisher` port (the
 *          `cloudflare_queues` publisher on Workers), and Cloudflare Queues delivers it to `consumeJobBatch`; the job
 *          row, its dead letters and its batches stay in Postgres (`queue.jobs`, `queue.job_batches`), so `deadLetters`,
 *          `redrive`, batches and the dashboards read the same tables on either target.
 * Boundary: no polling: `reserve` answers `undefined`, as the engine target's `broker` driver does. A job whose `runAt`
 *           is within Queues' 12-hour delay cap is sent with `delaySeconds`; a later one stays waiting in Postgres and
 *           the minute Cron Trigger publishes it when due. Priority and scope concurrency are not applied by Queues
 *           (documented, as for `broker`). Postgres is reached only through the `Database` port, which the Workers
 *           target binds to the `hyperdrive` driver, so the rows are written in the caller's transaction and its
 *           row-level-security scope (fail closed).
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0148 (decisions 1, 2 and 3); ADR 0266 (decision 5).
 */
import type { Clock, PublicId } from "@stackra/contracts";
import { Driver } from "@stackra/container";
import type { Database } from "@stackra/database";

import { QueueDriver } from "#contracts/ports/queue-driver.port";
import type { BrokerPublisher } from "#contracts/ports/broker-publisher.port";
import type { JobBatch } from "#contracts/types/job-batch.type";
import type { JobClaim } from "#contracts/types/job-claim.type";
import type { JobError } from "#contracts/types/job-error.type";
import type { QueuedJob } from "#contracts/types/queued-job.type";

/** The message of a stub method that lane `queue` fills. */
const NOT_YET = "not implemented in contract: CloudflareQueuesQueueDriver (STA-3397, lane queue)";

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

  /**
   * @param broker - the broker publisher; config `queue.broker.driver` selects `cloudflare_queues` on Workers.
   * @param database - the service database (`hyperdrive` on Workers).
   * @param clock - the time source of `delaySeconds`.
   */
  constructor(broker: BrokerPublisher, database: Database, clock: Clock) {
    super();
    this.broker = broker;
    this.database = database;
    this.clock = clock;
  }

  /**
   * `push` of the port, declared by the contract.
   *
   * @throws Error always, until lane `queue` fills it.
   */
  push(_job: QueuedJob): Promise<boolean> {
    throw new Error(NOT_YET);
  }

  /**
   * `reserve` of the port, declared by the contract.
   *
   * @throws Error always, until lane `queue` fills it; then answers `undefined` (Queues delivers).
   */
  reserve(_queue: string | undefined, _now: Date): Promise<JobClaim | undefined> {
    throw new Error(NOT_YET);
  }

  /**
   * `load` of the port, declared by the contract.
   *
   * @throws Error always, until lane `queue` fills it.
   */
  load(_id: PublicId<"job">): Promise<QueuedJob | undefined> {
    throw new Error(NOT_YET);
  }

  /**
   * `retry` of the port, declared by the contract.
   *
   * @throws Error always, until lane `queue` fills it.
   */
  retry(_id: PublicId<"job">, _runAt: Date, _error: JobError): Promise<void> {
    throw new Error(NOT_YET);
  }

  /**
   * `release` of the port, declared by the contract.
   *
   * @throws Error always, until lane `queue` fills it.
   */
  release(_id: PublicId<"job">, _runAt: Date): Promise<void> {
    throw new Error(NOT_YET);
  }

  /**
   * `deadLetter` of the port, declared by the contract.
   *
   * @throws Error always, until lane `queue` fills it.
   */
  deadLetter(_id: PublicId<"job">, _error: JobError): Promise<void> {
    throw new Error(NOT_YET);
  }

  /**
   * `remove` of the port, declared by the contract.
   *
   * @throws Error always, until lane `queue` fills it.
   */
  remove(_id: PublicId<"job">): Promise<void> {
    throw new Error(NOT_YET);
  }

  /**
   * `deadLetters` of the port, declared by the contract.
   *
   * @throws Error always, until lane `queue` fills it.
   */
  deadLetters(_queue: string | undefined, _limit: number): Promise<readonly QueuedJob[]> {
    throw new Error(NOT_YET);
  }

  /**
   * `claimDead` of the port, declared by the contract.
   *
   * @throws Error always, until lane `queue` fills it.
   */
  claimDead(_options: {
    readonly queue?: string;
    readonly id?: PublicId<"job">;
    readonly limit: number;
  }): Promise<readonly JobClaim[]> {
    throw new Error(NOT_YET);
  }

  /**
   * `redrive` of the port, declared by the contract.
   *
   * @throws Error always, until lane `queue` fills it.
   */
  redrive(_id: PublicId<"job">, _now: Date): Promise<boolean> {
    throw new Error(NOT_YET);
  }

  /**
   * `openBatch` of the port, declared by the contract.
   *
   * @throws Error always, until lane `queue` fills it.
   */
  openBatch(_batch: JobBatch): Promise<void> {
    throw new Error(NOT_YET);
  }

  /**
   * `settleBatch` of the port, declared by the contract.
   *
   * @throws Error always, until lane `queue` fills it.
   */
  settleBatch(_id: string, _failed: boolean): Promise<JobBatch | undefined> {
    throw new Error(NOT_YET);
  }

  /**
   * `batch` of the port, declared by the contract.
   *
   * @throws Error always, until lane `queue` fills it.
   */
  batch(_id: string): Promise<JobBatch | undefined> {
    throw new Error(NOT_YET);
  }
}
