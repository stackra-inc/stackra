/**
 * Stackra file contract:
 * Purpose: `WEBHOOKS_CONFIG_SCHEMA`, the zod schema this package ships for `WebhooksConfig`: the S3 bucket grants
 *          (`<scope path>=<bucket>@<12-digit AWS account>`) and the platform-declared receiver hosts the egress guard
 *          may reach on the floor.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults; they equal `WebhooksOptions`' initializers (tested). Both default to empty: no S3 target
 *           is written and no private receiver is reached until the platform's configuration says so (fail closed).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0546 (decision 6); ADR 0422.
 */
import { z } from "zod";

import { S3_BUCKET_GRANT } from "#core/constants/s3-bucket-grant.constant";

/** The shipped `WebhooksConfig$`. */
export const WEBHOOKS_CONFIG_SCHEMA = z.object({
  s3Buckets: z.array(z.string().regex(S3_BUCKET_GRANT)).default([]),
  trustedHosts: z.array(z.string().min(1)).default([]),
});
