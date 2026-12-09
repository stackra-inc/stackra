/**
 * Stackra file contract:
 * Purpose: unit tests of `FILESYSTEM_CONFIG_SCHEMA`: full defaults from `{}`, nested defaults from `undefined`, the
 *          disk names closed to the shipped drivers, URLs checked, the S3 request timeout (60 s by default, above zero and
 *          at most five minutes), and the generated host form
 *          `Base$.shape.s3.unwrap().default(...)`.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decision 26).
 */
import { Duration } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { FILESYSTEM_CONFIG_SCHEMA } from "#core/constants/filesystem-config-schema.constant";

const DEFAULT_S3 = {
  bucket: "",
  region: "us-east-1",
  endpoint: null,
  forcePathStyle: false,
  timeout: Duration.seconds(60),
};

describe("FILESYSTEM_CONFIG_SCHEMA", () => {
  it("parses {} to the full defaults", () => {
    expect(FILESYSTEM_CONFIG_SCHEMA.parse({})).toEqual({
      disk: "memory",
      root: "storage",
      url: null,
      s3: DEFAULT_S3,
      gcs: { bucket: "", projectId: null },
      encore: { bucket: "" },
      r2: {
        binding: "FILES",
        presign: "none",
        credentials: { accessKeyId: "AWS_ACCESS_KEY_ID", secretAccessKey: "AWS_SECRET_ACCESS_KEY" },
      },
      health: { timeout: "PT2S", critical: true, path: ".health" },
    });
  });

  it("takes an R2 binding, a presign mode and credential secret names, and refuses others", () => {
    expect(
      FILESYSTEM_CONFIG_SCHEMA.parse({ disk: "r2", r2: { binding: "UPLOADS", presign: "s3" } }).r2,
    ).toEqual({
      binding: "UPLOADS",
      presign: "s3",
      credentials: { accessKeyId: "AWS_ACCESS_KEY_ID", secretAccessKey: "AWS_SECRET_ACCESS_KEY" },
    });
    expect(FILESYSTEM_CONFIG_SCHEMA.safeParse({ r2: { binding: "files" } }).success).toBe(false);
    expect(FILESYSTEM_CONFIG_SCHEMA.safeParse({ r2: { presign: "always" } }).success).toBe(false);
    expect(
      FILESYSTEM_CONFIG_SCHEMA.safeParse({ r2: { credentials: { accessKeyId: "aws key" } } })
        .success,
    ).toBe(false);
  });

  it("gives the nested default for an absent s3 and fills a partial one", () => {
    expect(FILESYSTEM_CONFIG_SCHEMA.shape.s3.parse(undefined)).toEqual(DEFAULT_S3);
    expect(FILESYSTEM_CONFIG_SCHEMA.parse({ s3: { bucket: "acme-files" } }).s3).toEqual({
      ...DEFAULT_S3,
      bucket: "acme-files",
    });
  });

  it("takes an S3 request timeout and refuses one that is not above zero or is past five minutes", () => {
    expect(
      FILESYSTEM_CONFIG_SCHEMA.parse({ s3: { timeout: Duration.seconds(20) } }).s3.timeout,
    ).toBe(Duration.seconds(20));
    for (const timeout of ["PT0S", "PT6M", "slow"])
      expect(FILESYSTEM_CONFIG_SCHEMA.safeParse({ s3: { timeout } }).success).toBe(false);
  });

  it("takes an empty or a bucket key for the Encore bucket, and nothing else", () => {
    expect(
      FILESYSTEM_CONFIG_SCHEMA.parse({ encore: { bucket: "catalogue.product_images" } }).encore,
    ).toEqual({
      bucket: "catalogue.product_images",
    });
    expect(FILESYSTEM_CONFIG_SCHEMA.safeParse({ encore: { bucket: "care-files" } }).success).toBe(
      false,
    );
  });

  it("takes the runway values of the template", () => {
    expect(FILESYSTEM_CONFIG_SCHEMA.parse({ disk: "r2" }).disk).toBe("r2");
    expect(FILESYSTEM_CONFIG_SCHEMA.parse({ disk: "local" }).disk).toBe("local");
    expect(FILESYSTEM_CONFIG_SCHEMA.parse({ disk: "s3" }).disk).toBe("s3");
  });

  it("refuses an unknown disk, a bad URL and an empty root", () => {
    expect(FILESYSTEM_CONFIG_SCHEMA.safeParse({ disk: "ftp" }).success).toBe(false);
    expect(FILESYSTEM_CONFIG_SCHEMA.safeParse({ url: "not a url" }).success).toBe(false);
    expect(FILESYSTEM_CONFIG_SCHEMA.safeParse({ root: "" }).success).toBe(false);
    expect(FILESYSTEM_CONFIG_SCHEMA.safeParse({ s3: { endpoint: "nope" } }).success).toBe(false);
  });

  it("is extended by a host's generated schema", () => {
    const Host$ = FILESYSTEM_CONFIG_SCHEMA.extend({
      s3: FILESYSTEM_CONFIG_SCHEMA.shape.s3.unwrap().default(() => ({
        ...FILESYSTEM_CONFIG_SCHEMA.shape.s3.parse(undefined),
        bucket: "acme-files",
      })),
    });
    expect(Host$.parse({}).s3).toEqual({ ...DEFAULT_S3, bucket: "acme-files" });
  });
});
