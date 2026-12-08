/**
 * Stackra file contract:
 * Purpose: `QueueOptions`, the shape of `QueueConfig`: which queue driver stores or carries the jobs.
 *          `health` tunes `QueueHealthIndicatorDriver`, the `/readyz` probe; `cloudflareQueues` tunes the Workers
 *          target's `cloudflare_queues` driver and its minute sweep (ADR 0542 decision 4).
 * Boundary: a shape class; it registers this package's own schema (`QUEUE_CONFIG_SCHEMA`) for itself when the module
 *           loads, so `buildConfig(QueueConfig)` validates with no generated file. Deploy-time values only; queue sizes
 *           and worker counts are runway's.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 4, 19 and 26); ADR 0305 (rule 34); ADR 0148 (decision 3: the Postgres queue
 *                     on-prem).
 */
import "#core/types/queue-driver-names.type";

import type { DriverName } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { Field, registerSchemas, Schema } from "@stackra/validation";

import type { QueueDriver } from "#contracts/ports/queue-driver.port";
import { QUEUE_CONFIG_SCHEMA } from "#core/constants/queue-config-schema.constant";

/**
 * The queue settings.
 *
 * @example
 * export class QueueConfig extends BaseQueueConfig {
 *   override driver: DriverName<QueueDriver> = "memory";
 * }
 */
export class QueueOptions extends Schema {
  /** How `QueueHealthIndicatorDriver` probes the queue for `/readyz`. */
  // reason: a nested option a host override replaces whole; the shipped config schema holds its rules
  @Field(QUEUE_CONFIG_SCHEMA.shape.health)
  health: {
    /** How long the probe may take. */
    timeout: Duration;
    /** Whether a failed probe fails readiness; `false` reports `degraded` instead. */
    critical: boolean;
  } = { timeout: Duration.seconds(2), critical: true };

  /** How the `cloudflare_queues` driver (the Workers target) waits for a row and sweeps overdue jobs. */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(QUEUE_CONFIG_SCHEMA.shape.cloudflareQueues)
  cloudflareQueues: {
    /**
     * How long after its due time a delivered job whose row is not visible yet is retried before it counts as never
     * committed (the push's transaction rolled back) and its message is acknowledged.
     */
    commitGrace: Duration;
    /**
     * How long past due a waiting job (or past its lease a running one) stays before the minute sweep publishes it
     * again: a message that was lost or dead-lettered by Queues never strands a job.
     */
    sweepAfter: Duration;
    /** The most jobs one sweep publishes again. */
    sweepLimit: number;
  } = { commitGrace: Duration.minutes(1), sweepAfter: Duration.minutes(5), sweepLimit: 100 };

  /**
   * Which driver runs: `postgres` keeps jobs in the service's database; `memory` in the process; `broker` publishes them
   * to the generated Pub/Sub topics (SaaS), keeping only dead letters in the database; `cloudflare_queues` keeps the
   * rows in the database and delivers through Cloudflare Queues (the Workers target).
   */
  driver: DriverName<QueueDriver> = "postgres";

  /**
   * The member whose jobs this service stores and reserves (`STACKRA_QUEUE_NAMESPACE`, which Runway's Compose target
   * sets to the member key): the `postgres` driver prefixes each queue name and unique key with it, so members whose
   * processes share one database never take each other's jobs. Empty (the default) keeps the names as they are.
   */
  namespace = "";
}

registerSchemas([[QueueOptions, QUEUE_CONFIG_SCHEMA]]);
