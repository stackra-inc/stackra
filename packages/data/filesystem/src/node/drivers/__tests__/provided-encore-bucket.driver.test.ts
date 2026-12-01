/**
 * Stackra file contract:
 * Purpose: unit tests of `ProvidedEncoreBucketDriver` and `provideEncoreBuckets`: the driver is the `EncoreBucket`
 *          port, picks the bucket `filesystem.encore.bucket` names (or the only one provided), forwards every call to
 *          it, and refuses with the declared keys when none is provided, the key is unknown, or several are provided
 *          and none is named; `provideEncoreBuckets` refuses a bucket missing a call; the `encore_bucket` disk runs on
 *          it end to end.
 * Boundary: test only; the buckets are in-memory stand-ins for Encore's `Bucket`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0124; ADR 0465; STA-2935.
 */
import { buildConfig } from "@stackra/config";
import { afterEach, describe, expect, it } from "@stackra/testing";

import { FilesystemConfig } from "#config/filesystem.config";
import { EncoreBucket } from "#contracts/ports/encore-bucket.port";
import { EncoreBucketFileSystemDriver } from "#node/drivers/encore-bucket-file-system.driver";
import { ProvidedEncoreBucketDriver } from "#node/drivers/provided-encore-bucket.driver";
import { provideEncoreBuckets } from "#node/functions/provide-encore-buckets.function";
import type { EncoreBucketCalls } from "#node/types/encore-bucket-calls.type";

/** An in-memory bucket, as the generated file's closures over an Encore `Bucket` would answer. */
function memoryBucket(
  label: string,
  isPublic: boolean,
): EncoreBucketCalls & {
  readonly objects: Map<string, { data: Uint8Array; contentType?: string }>;
} {
  const objects = new Map<string, { data: Uint8Array; contentType?: string }>();
  return {
    objects,
    upload: async (name, data, options) => {
      objects.set(name, {
        data,
        ...(options?.contentType === undefined ? {} : { contentType: options.contentType }),
      });
      return { name };
    },
    download: async (name) => {
      const object = objects.get(name);
      if (object === undefined) throw new Error("object not found");
      return object.data;
    },
    exists: async (name) => objects.has(name),
    remove: async (name) => {
      objects.delete(name);
    },
    list: async function* (query) {
      for (const [name, object] of objects)
        if (name.startsWith(query.prefix ?? "")) yield { name, size: object.data.byteLength };
    },
    attrs: async (name) => {
      const object = objects.get(name);
      if (object === undefined) throw new Error("object not found");
      return {
        size: object.data.byteLength,
        ...(object.contentType === undefined ? {} : { contentType: object.contentType }),
      };
    },
    publicUrl: (name) => {
      if (!isPublic) throw new Error(`${label} is not a public bucket`);
      return `https://cdn.example/${label}/${name}`;
    },
    signedUploadUrl: async (name, options) => ({
      url: `https://signed.example/${label}/${name}?put&ttl=${options.ttl}`,
    }),
    signedDownloadUrl: async (name, options) => ({
      url: `https://signed.example/${label}/${name}?get&ttl=${options.ttl}`,
    }),
  };
}

/** The filesystem config with `encore.bucket` set to `bucket`. */
function config(bucket = ""): FilesystemConfig {
  return buildConfig(FilesystemConfig, { values: { disk: "encore_bucket", encore: { bucket } } });
}

describe(ProvidedEncoreBucketDriver, () => {
  afterEach(() => {
    provideEncoreBuckets({});
  });

  it("is the EncoreBucket port and forwards every call to the only provided bucket", async () => {
    const photos = memoryBucket("photos", true);
    provideEncoreBuckets({ "catalogue.photos": photos });
    const bucket = new ProvidedEncoreBucketDriver(config());
    expect(bucket).toBeInstanceOf(EncoreBucket);
    await bucket.upload("a.txt", new TextEncoder().encode("hi"), { contentType: "text/plain" });
    await expect(bucket.exists("a.txt")).resolves.toBe(true);
    expect(new TextDecoder().decode(await bucket.download("a.txt"))).toBe("hi");
    await expect(bucket.attrs("a.txt")).resolves.toEqual({ size: 2, contentType: "text/plain" });
    const listed: string[] = [];
    for await (const entry of bucket.list({ prefix: "a" })) listed.push(entry.name);
    expect(listed).toEqual(["a.txt"]);
    expect(bucket.publicUrl("a.txt")).toBe("https://cdn.example/photos/a.txt");
    await expect(bucket.signedUploadUrl("b.txt", { ttl: 60 })).resolves.toEqual({
      url: "https://signed.example/photos/b.txt?put&ttl=60",
    });
    await expect(bucket.signedDownloadUrl("a.txt", { ttl: 30 })).resolves.toEqual({
      url: "https://signed.example/photos/a.txt?get&ttl=30",
    });
    await bucket.remove("a.txt");
    await expect(bucket.exists("a.txt")).resolves.toBe(false);
  });

  it("picks the bucket filesystem.encore.bucket names", async () => {
    const photos = memoryBucket("photos", true);
    const exports = memoryBucket("exports", false);
    provideEncoreBuckets({ "catalogue.photos": photos, "identity.exports": exports });
    const bucket = new ProvidedEncoreBucketDriver(config("identity.exports"));
    await bucket.upload("x.csv", new Uint8Array([1]));
    expect([...exports.objects.keys()]).toEqual(["x.csv"]);
    expect(photos.objects.size).toBe(0);
    expect(() => bucket.publicUrl("x.csv")).toThrow(/not a public bucket/);
  });

  it("refuses when no bucket is provided, the key is unknown, or several are provided and none is named", () => {
    expect(() => new ProvidedEncoreBucketDriver(config())).toThrow(/declared: none/);
    provideEncoreBuckets({
      "catalogue.photos": memoryBucket("photos", true),
      "identity.exports": memoryBucket("exports", false),
    });
    expect(() => new ProvidedEncoreBucketDriver(config())).toThrow(
      /needs `filesystem\.encore\.bucket`: the generated app declares catalogue\.photos, identity\.exports/,
    );
    expect(() => new ProvidedEncoreBucketDriver(config("billing.invoices"))).toThrow(
      /no bucket "billing\.invoices" \(declared: catalogue\.photos, identity\.exports\)/,
    );
  });

  it("backs the encore_bucket disk end to end", async () => {
    const files = memoryBucket("files", false);
    provideEncoreBuckets({ "files.documents": files });
    const disk = new EncoreBucketFileSystemDriver(new ProvidedEncoreBucketDriver(config()));
    await disk.write("exports/orders.csv", "id\n1", { contentType: "text/csv" });
    expect(new TextDecoder().decode(await disk.read("exports/orders.csv"))).toBe("id\n1");
    expect([...files.objects.keys()]).toEqual(["exports/orders.csv"]);
  });
});

describe(provideEncoreBuckets, () => {
  it("refuses a bucket missing one of the port's calls", () => {
    const { objects: _objects, ...calls } = memoryBucket("photos", true);
    expect(() =>
      provideEncoreBuckets({
        "catalogue.photos": {
          ...calls,
          signedUploadUrl: undefined,
        } as unknown as EncoreBucketCalls,
      }),
    ).toThrow(/`signedUploadUrl` of the bucket catalogue\.photos/);
  });
});
