/**
 * Stackra file contract:
 * Purpose: `EncoreBucketCalls`, one Encore object-storage bucket as the generated `stackra-encore/<member>/buckets.ts`
 *          hands it over: the `EncoreBucket` port's members, each a closure over the Encore `Bucket`'s own method.
 * Boundary: a type only, shaped as the port (`upload` takes the bytes as a `Uint8Array`; the generated file passes
 *           `Buffer.from(data)` to Encore). A private bucket's `publicUrl` throws, because Encore refuses `publicUrl` on
 *           one at build time.
 * Runtime: node
 * Governing contract: ADR 0124 (Encore is generated); ADR 0465; STA-2935.
 */
import type { EncoreBucket } from "#contracts/ports/encore-bucket.port";

/** The calls of one Encore bucket. */
export type EncoreBucketCalls = {
  readonly [
    Member in
      | "upload"
      | "download"
      | "exists"
      | "remove"
      | "list"
      | "attrs"
      | "publicUrl"
      | "signedUploadUrl"
      | "signedDownloadUrl"
  ]: EncoreBucket[Member];
};
