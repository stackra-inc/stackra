/**
 * Stackra file contract:
 * Purpose: the deploy-time configuration of @stackra/webhooks, its fields from `WebhooksOptions`: the S3 bucket grants
 *          and the platform-declared private receiver hosts. A field's type is its rule and its initializer the
 *          default; a host overrides it with a `<Host>WebhooksConfig` subclass that declares `override` members only.
 * Boundary: values only; never varies per tenant (that would be a setting) and never holds a secret value.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 19); ADR 0146 (configuration layers); ADR 0546 (decision 6).
 */
import { Config } from "@stackra/config";

import { WebhooksOptions } from "#core/schemas/webhooks-options.schema";

/** The configuration of @stackra/webhooks; its key is the package key, because the file is named after the package. */
export class WebhooksConfig extends Config({ schema: WebhooksOptions }) {}
