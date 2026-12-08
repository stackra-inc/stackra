/**
 * Stackra file contract:
 * Purpose: the deploy-time configuration of @stackra/subscriptions, its fields from `SubscriptionsOptions`. A field's
 *          type is its rule and its initializer the default; a host overrides it with a `<Host>SubscriptionsConfig`
 *          subclass that declares `override` members only.
 * Boundary: values only; never varies per tenant (that is a setting) and never holds a secret value.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 19); ADR 0146 (configuration layers).
 */
import { Config } from "@stackra/config";

import { SubscriptionsOptions } from "#core/schemas/subscriptions-options.schema";

/** The configuration of @stackra/subscriptions; its key is the package key, because the file is named after the package. */
export class SubscriptionsConfig extends Config({ schema: SubscriptionsOptions }) {}
