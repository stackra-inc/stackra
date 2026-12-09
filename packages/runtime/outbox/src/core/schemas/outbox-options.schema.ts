/**
 * Stackra file contract:
 * Purpose: `OutboxOptions`, the shape of `OutboxConfig`: the one driver choice for the message store, the inbox and
 *          the change log, the `EventPublisher` driver the relay publishes through (`publisher`, the port's config
 *          selector, so gen and the container pick it by config on every target, STA-3846), the relay's batch window,
 *          the change log's retention, and the dead-letter and inbox prune window.
 * Boundary: a schema class registered with the shipped `OUTBOX_CONFIG_SCHEMA` (gen compiles it once it compiles
 *           packages); the initializer equals the schema's default.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 26); ADR 0146 as amended.
 */
import "#core/types/outbox-driver-names.type";

import type { DriverName } from "@stackra/container";
import { Int, registerSchemas, Schema } from "@stackra/validation";

import type { EventPublisher } from "#contracts/ports/event-publisher.port";
import type { OutboxDriver } from "#contracts/ports/outbox-driver.port";
import { OUTBOX_CONFIG_SCHEMA } from "#core/constants/outbox-config-schema.constant";

/**
 * The outbox options.
 *
 * @example
 * export class OutboxConfig extends Config({ schema: OutboxOptions }) {}
 */
export class OutboxOptions extends Schema {
  /**
   * How long, in seconds (0 to 60), the relay lets due messages gather before it delivers them: a tick waits until the
   * oldest due message has been due this long, or a full batch is due. `0` delivers at once (ADR 0221's lag); a
   * service that sends in batches (the audit read trail, five seconds) sets it in runway.
   */
  @Int({
    min: 0,
    max: 60,
  })
  batchWindowSeconds = 0;

  /**
   * How many days (1 to 400) the change log keeps a change after it was written, whether or not every consumer read it;
   * a consumer replays or backfills within this window. Whole daily partitions are dropped once they are older.
   */
  @Int({
    min: 1,
    max: 400,
  })
  changeRetentionDays = 7;

  /**
   * After how many days (1 to 400) the `outbox_message.prune` job deletes a dead-lettered message (from its dead time)
   * and a received event id of the inbox (from its receipt). The inbox window must outlast every producer's retries.
   */
  @Int({
    min: 1,
    max: 400,
  })
  pruneAfterDays = 30;

  /** Which driver runs: `postgres` keeps messages and ids in the service's database; `memory` in the process. */
  driver: DriverName<OutboxDriver> = "postgres";

  /**
   * Which `EventPublisher` driver the relay publishes integration events through: `broker` (the default) hands each
   * event to @stackra/queue's `BrokerPublisher`, so `queue.broker.driver` decides the carrier (Cloudflare Queues on
   * the Workers target, Encore Pub/Sub or a Valkey stream on the engine, in process with `memory`); `inbox` delivers
   * straight into this service's own inbox, for a single Node process. A Worker loads `broker` only, so gen refuses a
   * Workers environment that selects `inbox` (`worker_driver_not_loadable`).
   */
  publisher: DriverName<EventPublisher> = "broker";
}

registerSchemas([[OutboxOptions, OUTBOX_CONFIG_SCHEMA]]);
