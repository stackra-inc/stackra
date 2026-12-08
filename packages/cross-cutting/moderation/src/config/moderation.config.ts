/**
 * Stackra file contract:
 * Purpose: the deploy-time configuration of @stackra/moderation, its fields from `ModerationOptions`. A field's type is
 *          its rule and its initializer the default; a host overrides it with a `<Host>ModerationConfig` subclass that
 *          declares `override` members only.
 * Boundary: values only; never varies per tenant (that is a setting) and never holds a secret value.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 19); ADR 0146 (configuration layers).
 */
import { Config } from "@stackra/config";

import { ModerationOptions } from "#core/schemas/moderation-options.schema";

/** The configuration of @stackra/moderation; its key is the package key, because the file is named after the package. */
export class ModerationConfig extends Config({ schema: ModerationOptions }) {}
