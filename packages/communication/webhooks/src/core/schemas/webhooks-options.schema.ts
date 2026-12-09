/**
 * Stackra file contract:
 * Purpose: `WebhooksOptions`, the fields of `WebhooksConfig`: `deliveryTimeout`, how long one outbound delivery waits
 *          for the receiver's response headers, and `objectTimeout`, how long one `s3` object write waits for the
 *          bucket (ADR 0260 amendment 2026-12-09, STA-3923).
 * Boundary: a shape class: fields, types and defaults only; it registers `WEBHOOKS_CONFIG_SCHEMA` for itself when the
 *           module loads, so `buildConfig(WebhooksConfig)` validates with no generated file. A timeout is a
 *           `Duration` above zero and at most five minutes (`isOutboundTimeout`).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 26); ADR 0146 (configuration layers); ADR 0224 (decision 3); ADR 0260
 *                     (amendment 2026-12-09, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { Field, registerSchemas, Schema } from "@stackra/validation";

import { WEBHOOKS_CONFIG_SCHEMA } from "#core/constants/webhooks-config-schema.constant";

/**
 * The webhooks options.
 *
 * @example
 * export class WebhooksConfig extends BaseWebhooksConfig {
 *   override objectTimeout = Duration.seconds(30);
 * }
 */
export class WebhooksOptions extends Schema {
  /**
   * How long the `http` sender waits for a receiver's response headers; an endpoint that does not answer fails the
   * attempt, which the queue retries. 15 seconds by default, the cap ADR 0224 decision 3 set before it was
   * configurable (a receiver is a stranger's server, slower than a first-party API).
   */
  // reason: a duration in either form, stored canonical; the shipped config schema holds its rule
  @Field(WEBHOOKS_CONFIG_SCHEMA.shape.deliveryTimeout)
  deliveryTimeout: Duration = Duration.seconds(15);

  /** How long the `s3` sink waits for one `PutObject` to a bucket; 10 seconds by default (a small signed body). */
  // reason: a duration in either form, stored canonical; the shipped config schema holds its rule
  @Field(WEBHOOKS_CONFIG_SCHEMA.shape.objectTimeout)
  objectTimeout: Duration = Duration.seconds(10);
}

registerSchemas([[WebhooksOptions, WEBHOOKS_CONFIG_SCHEMA]]);
