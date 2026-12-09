/**
 * Stackra file contract:
 * Purpose: unit tests of `s3BucketOwnerOf`: a grant covers its scope and the scopes under it, for its bucket only, and
 *          answers its account; a sibling scope with a common prefix, another bucket, no grant or a malformed grant
 *          covers nothing.
 * Boundary: test only; pure function.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0546 (decision 6); ADR 0422 (decision 4).
 */
import { describe, expect, it } from "@stackra/testing";

import { s3BucketOwnerOf } from "#core/functions/s3-bucket-owner-of.function";

const GRANTS = ["platform.acme=acme-siem@123456789012", "platform.globex=globex-logs@210987654321"];

describe(s3BucketOwnerOf, () => {
  it("answers the granted account for the scope and every scope under it", () => {
    expect(s3BucketOwnerOf(GRANTS, "platform.acme", { bucket: "acme-siem" })).toBe("123456789012");
    expect(s3BucketOwnerOf(GRANTS, "platform.acme.shop_eu", { bucket: "acme-siem" })).toBe(
      "123456789012",
    );
    expect(s3BucketOwnerOf(GRANTS, "platform.globex", { bucket: "globex-logs" })).toBe(
      "210987654321",
    );
  });

  it("covers nothing else", () => {
    expect(s3BucketOwnerOf(GRANTS, "platform.acme2", { bucket: "acme-siem" })).toBeUndefined();
    expect(s3BucketOwnerOf(GRANTS, "platform", { bucket: "acme-siem" })).toBeUndefined();
    expect(s3BucketOwnerOf(GRANTS, "platform.acme", { bucket: "globex-logs" })).toBeUndefined();
    expect(s3BucketOwnerOf([], "platform.acme", { bucket: "acme-siem" })).toBeUndefined();
    expect(
      s3BucketOwnerOf(["platform.acme=acme-siem@123"], "platform.acme", { bucket: "acme-siem" }),
    ).toBeUndefined();
  });
});
