/**
 * Stackra file contract:
 * Purpose: unit tests of `presignS3Url`: it reproduces AWS's published SigV4 query-string example signature, addresses
 *          a bucket by host or by path, signs a content type alongside `host`, encodes keys per segment, and refuses a
 *          lifetime outside 1 second to 7 days and an endpoint that is not a URL.
 * Boundary: test only; the credentials are AWS's documented example pair, not a real key.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 4); AWS SigV4 (query-string auth example).
 */
import { describe, expect, it } from "@stackra/testing";

import { presignS3Url } from "#worker/functions/presign-s3-url.function";

/** AWS's documented SigV4 presigned GET example (examplebucket/test.txt, 2013-05-24, one day). */
const AWS_EXAMPLE = {
  method: "GET",
  bucket: "examplebucket",
  key: "test.txt",
  region: "us-east-1",
  endpoint: "https://s3.amazonaws.com",
  forcePathStyle: false,
  accessKeyId: "AKIAIOSFODNN7EXAMPLE",
  secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
  expiresIn: 86_400,
  now: new Date("2013-05-24T00:00:00Z"),
} as const;

describe("presignS3Url", () => {
  it("reproduces AWS's published example signature", async () => {
    expect(await presignS3Url(AWS_EXAMPLE)).toBe(
      "https://examplebucket.s3.amazonaws.com/test.txt?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20130524T000000Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404",
    );
  });

  it("addresses the bucket by path when asked, and encodes each key segment", async () => {
    const url = new URL(
      await presignS3Url({
        ...AWS_EXAMPLE,
        endpoint: "http://127.0.0.1:9000",
        forcePathStyle: true,
        key: "exports/q1 report (final).csv",
      }),
    );
    expect(url.host).toBe("127.0.0.1:9000");
    expect(url.pathname).toBe("/examplebucket/exports/q1%20report%20%28final%29.csv");
  });

  it("uses the AWS endpoint of the region when none is given", async () => {
    const url = new URL(
      await presignS3Url({ ...AWS_EXAMPLE, endpoint: null, region: "eu-west-1" }),
    );
    expect(url.host).toBe("examplebucket.s3.eu-west-1.amazonaws.com");
  });

  it("signs the headers the client must send, beside host", async () => {
    const plain = await presignS3Url({ ...AWS_EXAMPLE, method: "PUT" });
    const bound = await presignS3Url({
      ...AWS_EXAMPLE,
      method: "PUT",
      headers: { "Content-Type": " image/png " },
    });
    expect(new URL(bound).searchParams.get("X-Amz-SignedHeaders")).toBe("content-type;host");
    expect(new URL(bound).searchParams.get("X-Amz-Signature")).not.toBe(
      new URL(plain).searchParams.get("X-Amz-Signature"),
    );
  });

  it("refuses a lifetime outside 1 second to 7 days, and an endpoint that is not a URL", async () => {
    await expect(presignS3Url({ ...AWS_EXAMPLE, expiresIn: 0 })).rejects.toThrow(RangeError);
    await expect(presignS3Url({ ...AWS_EXAMPLE, expiresIn: 604_801 })).rejects.toThrow(RangeError);
    await expect(presignS3Url({ ...AWS_EXAMPLE, expiresIn: 1.5 })).rejects.toThrow(RangeError);
    await expect(presignS3Url({ ...AWS_EXAMPLE, endpoint: "not a url" })).rejects.toThrow(
      RangeError,
    );
    await expect(presignS3Url({ ...AWS_EXAMPLE, expiresIn: 604_800 })).resolves.toContain(
      "X-Amz-Expires=604800",
    );
  });
});
