/**
 * Stackra file contract:
 * Purpose: unit tests of `R2FileSystemDriver`: it passes the shared `FileSystem` suite over a stand-in bucket; a missing
 *          or non-R2 binding fails construction with a `TypeError` naming it; a large streamed write goes multipart in
 *          equal parts and a failed one is aborted; a retained write, a key with `..` and a missing object are refused;
 *          `url` reads `filesystem.url`; presigning is refused with `presign: none` (naming the setting), signs a GET
 *          and a content-type-bound PUT through the S3 API with `presign: s3`, and names a missing credential secret
 *          without its value.
 * Boundary: test only; the binding lookup is mocked to hand out an in-memory bucket (`memoryR2Bucket`), and the secret
 *           store is a map. No workerd and no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0142; ADR 0542 (decision 4); ADR 0222 (decision 2).
 */
import { buildConfig } from "@stackra/config";
import type { ConfigValues } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { kindOf } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { FilesystemConfig } from "#config/filesystem.config";
import { FileSystem } from "#contracts/ports/file-system.port";
import { FileNotFoundError } from "#core/errors/file-not-found.error";
import { RetentionUnsupportedError } from "#core/errors/retention-unsupported.error";
import { runFileSystemConformance } from "#testing/functions/run-file-system-conformance.function";
import { R2FileSystemDriver } from "#worker/drivers/r2-file-system.driver";

import { memoryR2Bucket } from "./fixtures/memory-r2-bucket.fixture";
import type { MemoryR2Bucket } from "./fixtures/memory-r2-bucket.fixture";

const worker = vi.hoisted(() => ({ bindings: {} as Record<string, unknown> }));

vi.mock("#worker/functions/worker-binding.function", () => ({
  workerBinding: (name: string) => worker.bindings[name],
}));

/** A secret store over a plain map. */
class MapSecretStore extends SecretStore {
  readonly values: Map<string, string>;

  constructor(values: Record<string, string> = {}) {
    super();
    this.values = new Map(Object.entries(values));
  }

  get(name: string): string | undefined {
    return this.values.get(name);
  }
}

/** The made-up S3 API token of the bucket. */
const SECRETS = { AWS_ACCESS_KEY_ID: "AKIDEXAMPLE", AWS_SECRET_ACCESS_KEY: "s3cr3t-value" };

let store: MemoryR2Bucket;

beforeEach(() => {
  store = memoryR2Bucket();
  worker.bindings = { FILES: store.bucket };
});

/** The shipped defaults, whose nested values an override spreads. */
const BASE = buildConfig(FilesystemConfig);

/** An `r2` disk over the stand-in bucket, with `values` over the config defaults. */
function disk(
  values: Partial<ConfigValues<FilesystemConfig>> = {},
  secrets: Record<string, string> = SECRETS,
): R2FileSystemDriver {
  return new R2FileSystemDriver(
    buildConfig(FilesystemConfig, { values: { disk: "r2", url: "https://files.test", ...values } }),
    new MapSecretStore(secrets),
  );
}

/** Presigning through the S3 API of a made-up R2 account. */
const PRESIGN: Partial<ConfigValues<FilesystemConfig>> = {
  r2: { ...BASE.r2, presign: "s3" },
  s3: {
    ...BASE.s3,
    bucket: "acme-files",
    region: "auto",
    endpoint: "https://acct.r2.cloudflarestorage.com",
  },
};

/**
 * `count` MiB of bytes, one MiB at a time.
 *
 * @yields each MiB, filled with its index.
 */
async function* mebibytes(count: number): AsyncGenerator<Uint8Array> {
  for (let index = 0; index < count; index += 1) yield new Uint8Array(1024 * 1024).fill(index);
}

describe("R2FileSystemDriver", () => {
  it("is a driver of the FileSystem port", () => {
    expect(kindOf(R2FileSystemDriver)).toEqual({ kind: "driver", options: { port: FileSystem } });
  });

  it("passes the shared FileSystem suite", async () => {
    const results = await runFileSystemConformance(() => disk());
    expect(results).toHaveLength(7);
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
  });

  it("fails construction without the configured binding, naming it", () => {
    worker.bindings = {};
    expect(() => disk()).toThrow(TypeError);
    expect(() => disk()).toThrow('"FILES"');
    worker.bindings = { UPLOADS: store.bucket };
    expect(() => disk({ r2: { ...BASE.r2, binding: "UPLOADS" } })).not.toThrow();
    worker.bindings = { FILES: { get: () => null } };
    expect(() => disk()).toThrow("is not an R2 bucket");
  });

  it("writes a large stream as a multipart upload of equal parts, and a small one as one put", async () => {
    const files = disk();
    await files.writeStream("exports/large.bin", mebibytes(17), { contentType: "application/zip" });
    expect(store.multipart).toMatchObject({ started: 1, aborted: 0 });
    expect(store.objects.get("exports/large.bin")?.bytes.byteLength).toBe(17 * 1024 * 1024);
    expect((await files.stat("exports/large.bin")).contentType).toBe("application/zip");
    await files.writeStream("exports/small.bin", mebibytes(2));
    expect(store.multipart.started).toBe(1);
    expect(store.objects.get("exports/small.bin")?.bytes.byteLength).toBe(2 * 1024 * 1024);
  });

  it("aborts a multipart upload that fails and stores nothing", async () => {
    store.multipart.failPart = 2;
    await expect(disk().writeStream("exports/broken.bin", mebibytes(20))).rejects.toThrow(
      "part 2 failed",
    );
    expect(store.multipart.aborted).toBe(1);
    expect(store.objects.has("exports/broken.bin")).toBe(false);
  });

  it("moves a large object by streaming it, and leaves a move onto itself alone", async () => {
    const files = disk();
    await files.writeStream("a/large.bin", mebibytes(9), { contentType: "video/mp4" });
    await files.move("a/large.bin", "b/large.bin");
    expect(store.objects.has("a/large.bin")).toBe(false);
    expect(store.objects.get("b/large.bin")?.bytes.byteLength).toBe(9 * 1024 * 1024);
    expect(store.objects.get("b/large.bin")?.contentType).toBe("video/mp4");
    await files.move("b/large.bin", "b//large.bin");
    expect(store.objects.has("b/large.bin")).toBe(true);
  });

  it("refuses a retained write, a key outside the disk and a missing object", async () => {
    const files = disk();
    await expect(
      files.write("legal/a.pdf", "x", { retainUntil: new Date("2030-01-01T00:00:00Z") }),
    ).rejects.toBeInstanceOf(RetentionUnsupportedError);
    await expect(files.write("../escape.txt", "x")).rejects.toThrow(RangeError);
    await expect(files.read("missing.txt")).rejects.toBeInstanceOf(FileNotFoundError);
    await expect(files.readStream("missing.txt")).rejects.toBeInstanceOf(FileNotFoundError);
    await expect(files.stat("missing.txt")).rejects.toBeInstanceOf(FileNotFoundError);
  });

  it("answers the public URL from filesystem.url, and refuses one when it is unset", () => {
    expect(disk().url("public/logo one.png")).toBe("https://files.test/public/logo%20one.png");
    expect(() => disk({ url: null }).url("public/logo.png")).toThrow("filesystem.url");
  });

  it("refuses to presign while filesystem.r2.presign is none, naming the setting", async () => {
    const files = disk();
    await expect(files.temporaryUrl("a.pdf", Duration.minutes(10))).rejects.toThrow(
      "filesystem.r2.presign",
    );
    await expect(
      files.signUpload("a.pdf", { contentType: "application/pdf", expiresIn: Duration.hours(1) }),
    ).rejects.toThrow(TypeError);
  });

  it("presigns a GET and a content-type-bound PUT through the S3 API", async () => {
    const files = disk(PRESIGN);
    const read = new URL(await files.temporaryUrl("reports/q1.pdf", Duration.minutes(10)));
    expect(read.host).toBe("acme-files.acct.r2.cloudflarestorage.com");
    expect(read.pathname).toBe("/reports/q1.pdf");
    expect(read.searchParams.get("X-Amz-Expires")).toBe("600");
    expect(read.searchParams.get("X-Amz-SignedHeaders")).toBe("host");
    expect(read.searchParams.get("X-Amz-Credential")).toMatch(
      /^AKIDEXAMPLE\/\d{8}\/auto\/s3\/aws4_request$/,
    );
    expect(read.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
    expect(read.toString()).not.toContain(SECRETS.AWS_SECRET_ACCESS_KEY);
    const upload = await files.signUpload("uploads/upl_1.png", {
      contentType: "image/png",
      expiresIn: Duration.hours(1),
    });
    expect(upload.method).toBe("PUT");
    expect(upload.headers).toEqual({ "content-type": "image/png" });
    expect(new URL(upload.url).searchParams.get("X-Amz-SignedHeaders")).toBe("content-type;host");
  });

  it("names a missing credential secret, never its value, and refuses a presign over seven days", async () => {
    await expect(
      disk(PRESIGN, { AWS_ACCESS_KEY_ID: "AKIDEXAMPLE" }).temporaryUrl(
        "a.pdf",
        Duration.minutes(1),
      ),
    ).rejects.toThrow("AWS_SECRET_ACCESS_KEY");
    await expect(disk(PRESIGN).temporaryUrl("a.pdf", Duration.days(8))).rejects.toThrow(RangeError);
    await expect(
      disk({ ...PRESIGN, s3: { ...BASE.s3, bucket: "" } }).temporaryUrl(
        "a.pdf",
        Duration.minutes(1),
      ),
    ).rejects.toThrow("filesystem.s3.bucket");
  });
});
