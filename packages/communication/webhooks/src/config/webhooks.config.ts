/**
 * Stackra file contract:
 * Purpose: `WebhooksConfig`, the deploy-time configuration of @stackra/webhooks (key `webhooks`): how long the `http`
 *          sender waits for a receiver's answer and how long the `s3` sink waits for a bucket's (ADR 0260 amendment
 *          2026-12-09, STA-3923).
 * Boundary: values only, from `WebhooksOptions`: a field's type is its rule and its initializer the default. A host
 *           overrides it as `class WebhooksConfig extends BaseWebhooksConfig` with `override` members only. Never
 *           varies per tenant (that would be a setting) and never holds a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 19); ADR 0146 (configuration layers); ADR 0260 (amendment 2026-12-09,
 *                     STA-3923).
 */
import { Config } from "@stackra/config";

import { WebhooksOptions } from "#core/schemas/webhooks-options.schema";

/**
 * The webhooks configuration; its key is the package key, because the file is named after the package.
 *
 * @example
 * export class WebhooksConfig extends BaseWebhooksConfig {
 *   override deliveryTimeout = Duration.seconds(20);
 * }
 */
export class WebhooksConfig extends Config({ schema: WebhooksOptions }) {}
