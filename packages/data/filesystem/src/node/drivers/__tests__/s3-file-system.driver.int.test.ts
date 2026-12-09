/**
 * Stackra file contract:
 * Purpose: integration test: `S3FileSystemDriver`, the engine target's bucket disk, passes the shared `FileSystem`
 *          conformance suite against a real S3-compatible store (MinIO in CI; R2's S3 API reads the same), multipart
 *          path included (`fs.stream-large`).
 * Boundary: integration tier (`.int`). Runs only where `STACKRA_TEST_S3_ENDPOINT` and `STACKRA_TEST_S3_BUCKET` name a
 *           store and an existing, empty-enough bucket, with the SDK's own credential chain (`AWS_ACCESS_KEY_ID`,
 *           `AWS_SECRET_ACCESS_KEY`) set for it; skipped elsewhere. The run writes under `conformance/` only and removes
 *           what it wrote.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0142 (every driver passes its port's suite); ADR 0542.
 */
import { buildConfig } from "@stackra/config";
import { Duration } from "@stackra/contracts";
import { afterAll, describe, expect, it } from "@stackra/testing";

import { FilesystemConfig } from "#config/filesystem.config";
import { S3FileSystemDriver } from "#node/drivers/s3-file-system.driver";
import { runFileSystemConformance } from "#testing/functions/run-file-system-conformance.function";

/** The store's endpoint (`http://127.0.0.1:9000` for MinIO). */
const ENDPOINT = process.env["STACKRA_TEST_S3_ENDPOINT"];

/** The bucket the run writes to. */
const BUCKET = process.env["STACKRA_TEST_S3_BUCKET"];

/** An `s3` disk over the test store, path-style as MinIO needs. */
function disk(): S3FileSystemDriver {
  return new S3FileSystemDriver(
    buildConfig(FilesystemConfig, {
      values: {
        disk: "s3",
        s3: {
          bucket: BUCKET ?? "",
          region: "us-east-1",
          endpoint: ENDPOINT ?? null,
          forcePathStyle: true,
          timeout: Duration.seconds(60),
        },
      },
    }),
  );
}

describe.skipIf(ENDPOINT === undefined || BUCKET === undefined)(
  "S3FileSystemDriver conformance",
  () => {
    afterAll(async () => {
      const files = disk();
      for (const key of await files.list("conformance/")) await files.delete(key);
    });

    it("passes every case of the shared FileSystem suite", async () => {
      const results = await runFileSystemConformance(() => disk());
      expect(results).toHaveLength(7);
      expect(results.flatMap((result) => result.mismatches)).toEqual([]);
    });
  },
);
