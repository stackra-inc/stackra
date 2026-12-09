/**
 * Stackra file contract:
 * Purpose: `s3BucketOwnerOf(grants, scopePath, target)`, the AWS account an S3 delivery target's bucket is granted
 *          under for an endpoint's scope, or undefined when no grant covers it: a grant
 *          `<scope path>=<bucket>@<account>` covers its own scope and every scope under it (`platform.acme` covers
 *          `platform.acme.shop_eu`, never `platform.acme2`), for that bucket only.
 * Boundary: pure. A malformed grant covers nothing. The account becomes the write's `ExpectedBucketOwner`, so a bucket
 *           that moved to another account, or one named by a tenant in someone else's account, is refused by S3 too.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 6); ADR 0422 (decision 4).
 */
import { S3_BUCKET_GRANT } from "#core/constants/s3-bucket-grant.constant";
import type { S3Target } from "#core/types/s3-target.type";

/**
 * The account `target`'s bucket is granted under for `scopePath`.
 *
 * @example
 * s3BucketOwnerOf(["platform.acme=acme-siem@123456789012"], "platform.acme.shop_eu", target); // "123456789012"
 * s3BucketOwnerOf(["platform.acme=acme-siem@123456789012"], "platform.other", target); // undefined
 */
export function s3BucketOwnerOf(
  grants: readonly string[],
  scopePath: string,
  target: Pick<S3Target, "bucket">,
): string | undefined {
  for (const grant of grants) {
    if (!S3_BUCKET_GRANT.test(grant)) continue;
    const [path = "", rest = ""] = grant.split("=", 2);
    const [bucket = "", owner = ""] = rest.split("@", 2);
    if (bucket === target.bucket && (scopePath === path || scopePath.startsWith(`${path}.`)))
      return owner;
  }
  return undefined;
}
