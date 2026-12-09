/**
 * Stackra file contract:
 * Purpose: `S3_BUCKET_GRANT`, the form of one `WebhooksConfig.s3Buckets` entry: `<scope path>=<bucket>@<account>`, an
 *          ltree scope path, an S3 bucket name and a 12-digit AWS account id.
 * Boundary: data only; the config schema and `s3BucketOwnerOf` read it, so a malformed grant is refused by the schema
 *           and covers nothing at delivery.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 6); ADR 0422 (decision 4).
 */

/** `<scope path>=<bucket>@<account>`: an ltree path, an S3 bucket name and a 12-digit AWS account id. */
export const S3_BUCKET_GRANT =
  /^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*=[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]@\d{12}$/u;
