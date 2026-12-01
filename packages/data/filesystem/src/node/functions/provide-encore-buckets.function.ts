/**
 * Stackra file contract:
 * Purpose: `provideEncoreBuckets`, what the generated `stackra-encore/<member>/buckets.ts` calls with the Encore
 *          buckets it declares (one per `.bucket.ts` class), keyed by bucket key, so the `provided` `EncoreBucket`
 *          driver reaches them without this package importing `encore.dev` (ADR 0124).
 * Boundary: replaces what an earlier call provided; refuses a bucket missing one of the port's calls, so a hand-edited
 *           file fails at boot instead of on the first write.
 * Runtime: node
 * Governing contract: ADR 0124 (Encore is generated); ADR 0465; STA-2935.
 */
import { ENCORE_BUCKETS } from "#node/constants/encore-buckets.constant";
import type { EncoreBucketCalls } from "#node/types/encore-bucket-calls.type";

/** Every call a bucket hands over. */
const CALLS: readonly (keyof EncoreBucketCalls)[] = [
  "upload",
  "download",
  "exists",
  "remove",
  "list",
  "attrs",
  "publicUrl",
  "signedUploadUrl",
  "signedDownloadUrl",
];

/**
 * Hands the Encore buckets of a service to the `provided` `EncoreBucket` driver.
 *
 * @param buckets - each bucket key to the calls of its Encore bucket.
 * @throws TypeError when a bucket misses a call.
 * @example
 * // stackra-encore/catalogue/buckets.ts (generated)
 * provideEncoreBuckets({ "catalogue.product_images": { upload: (name, data, options) => productImages.upload(name, Buffer.from(data), options), ... } });
 */
export function provideEncoreBuckets(buckets: Readonly<Record<string, EncoreBucketCalls>>): void {
  const map = new Map<string, EncoreBucketCalls>();
  for (const [key, calls] of Object.entries(buckets)) {
    for (const call of CALLS)
      if (typeof calls[call] !== "function")
        throw new TypeError(
          `provideEncoreBuckets: \`${call}\` of the bucket ${key} is not a function`,
        );
    map.set(key, calls);
  }
  ENCORE_BUCKETS.buckets = map;
}
