/**
 * Stackra file contract:
 * Purpose: `WebhooksOptions`, the fields of `WebhooksConfig`: which S3 buckets the platform's role may write webhook
 *          deliveries to, for which scopes and in which AWS account (`s3Buckets`), and the receiver hosts the platform
 *          itself declares reachable on a private network (`trustedHosts`).
 * Boundary: a shape class: fields, types and defaults only; it registers `WEBHOOKS_CONFIG_SCHEMA` for itself when the
 *           module loads. These are deploy-time platform decisions, never a tenant setting: a tenant cannot grant
 *           itself a bucket or a private host. A host overrides them in its own `src/config/webhooks.config.ts`.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 26); ADR 0146 (configuration layers); ADR 0546 (decision 6); ADR 0422.
 */
import { registerSchemas, Schema } from "@stackra/validation";

import { WEBHOOKS_CONFIG_SCHEMA } from "#core/constants/webhooks-config-schema.constant";

/**
 * The webhooks options.
 *
 * @example
 * export class WebhooksConfig extends BaseWebhooksConfig {
 *   override s3Buckets = ["platform.acme=acme-siem@123456789012"];
 * }
 */
export class WebhooksOptions extends Schema {
  /**
   * The S3 bucket grants, each `<scope path>=<bucket>@<12-digit AWS account>`: an endpoint of that scope or a scope
   * under it may deliver to that bucket, and every write names the account as `ExpectedBucketOwner`. Empty refuses
   * every `s3:` target.
   */
  s3Buckets: string[] = [];

  /**
   * Receiver hosts the platform declares (exact names or `*.` wildcards) that may sit on a private network, for a
   * self-hosted deployment's own receivers; a tenant's URL on the floor is refused otherwise.
   */
  trustedHosts: string[] = [];
}

registerSchemas([[WebhooksOptions, WEBHOOKS_CONFIG_SCHEMA]]);
