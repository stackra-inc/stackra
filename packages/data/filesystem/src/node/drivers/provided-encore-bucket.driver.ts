/**
 * Stackra file contract:
 * Purpose: the `provided` driver of the `EncoreBucket` port: the Encore bucket the generated app declared for the
 *          bucket key `filesystem.encore.bucket` names (or its only bucket when the key is empty), so the
 *          `encore_bucket` disk runs on a real Encore bucket with no hand-written code.
 * Boundary: imports no `encore.dev` (ADR 0124): it forwards each call to the bucket `provideEncoreBuckets` was handed by
 *           the generated `buckets.ts`. It picks the bucket when it is built and refuses, naming the provided keys,
 *           when there is none, the key is unknown, or the key is empty and several were provided.
 * Runtime: node
 * Governing contract: ADR 0124 (Encore is generated); ADR 0260 (a package that needs a runtime defines a port); ADR
 *                     0294 (decision 16); ADR 0465; STA-2935.
 */
import { Driver } from "@stackra/container";

import type { FilesystemConfig } from "#config/filesystem.config";
import { EncoreBucket } from "#contracts/ports/encore-bucket.port";
import { ENCORE_BUCKETS } from "#node/constants/encore-buckets.constant";
import type { EncoreBucketCalls } from "#node/types/encore-bucket-calls.type";

/** The bucket `key` names, or the only one when `key` is empty. */
function chosen(key: string): EncoreBucketCalls {
  const { buckets } = ENCORE_BUCKETS;
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  const keys = [...buckets.keys()].sort();
  const named = key === "" ? (keys.length === 1 ? keys[0] : undefined) : key;
  const calls = named === undefined ? undefined : buckets.get(named);
  if (calls !== undefined) return calls;
  const declared = keys.length === 0 ? "none" : keys.join(", ");
  throw new TypeError(
    key === "" && keys.length > 1
      ? `The provided Encore bucket needs \`filesystem.encore.bucket\`: the generated app declares ${declared}`
      : `The generated Encore app declares no bucket ${JSON.stringify(key === "" ? "(any)" : key)} ` +
          `(declared: ${declared}); add a .bucket.ts class or set \`filesystem.encore.bucket\` to a declared key`,
  );
}

/**
 * The Encore bucket the generated app declared, as the `encore_bucket` disk uses it.
 *
 * @example
 * // runway.yaml: config.filesystem: { disk: encore_bucket, encore: { bucket: catalogue.product_images } }
 * await files.write("exports/orders.csv", csv, { contentType: "text/csv" });
 */
export class ProvidedEncoreBucketDriver extends Driver(EncoreBucket) {
  private readonly calls: EncoreBucketCalls;

  /**
   * @param config - `encore.bucket`, the key of the bucket to use (empty for the only one).
   * @throws TypeError when the generated app provided no such bucket.
   */
  constructor(config: FilesystemConfig) {
    super();
    this.calls = chosen(config.encore.bucket);
  }

  /** Writes `data` to the object `name` in the chosen bucket. See `EncoreBucket.upload`. */
  upload(
    name: string,
    data: Uint8Array,
    options?: { readonly contentType?: string },
  ): Promise<unknown> {
    return this.calls.upload(name, data, options);
  }

  /** Reads the bytes of the object `name` from the chosen bucket. See `EncoreBucket.download`. */
  download(name: string): Promise<Uint8Array> {
    return this.calls.download(name);
  }

  /** Answers whether the object `name` is in the chosen bucket. See `EncoreBucket.exists`. */
  exists(name: string): Promise<boolean> {
    return this.calls.exists(name);
  }

  /** Deletes the object `name` from the chosen bucket. See `EncoreBucket.remove`. */
  remove(name: string): Promise<void> {
    return this.calls.remove(name);
  }

  /** Lists the objects of the chosen bucket under `query.prefix`. See `EncoreBucket.list`. */
  list(query: {
    readonly prefix?: string;
  }): AsyncIterable<{ readonly name: string; readonly size: number }> {
    return this.calls.list(query);
  }

  /** Reads the size and content type of the object `name`. See `EncoreBucket.attrs`. */
  attrs(name: string): Promise<{ readonly size: number; readonly contentType?: string }> {
    return this.calls.attrs(name);
  }

  /** See `EncoreBucket.publicUrl`; throws for a private bucket. */
  publicUrl(name: string): string {
    return this.calls.publicUrl(name);
  }

  /** Signs a URL that uploads the object `name` for `options.ttl`. See `EncoreBucket.signedUploadUrl`. */
  signedUploadUrl(
    name: string,
    options: { readonly ttl: number },
  ): Promise<{ readonly url: string }> {
    return this.calls.signedUploadUrl(name, options);
  }

  /** Signs a URL that downloads the object `name` for `options.ttl`. See `EncoreBucket.signedDownloadUrl`. */
  signedDownloadUrl(
    name: string,
    options: { readonly ttl: number },
  ): Promise<{ readonly url: string }> {
    return this.calls.signedDownloadUrl(name, options);
  }
}
