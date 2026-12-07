/**
 * Stackra file contract:
 * Purpose: `registeredBucket`, the registered bucket class a client names for an upload, or a `NotFoundError` when
 *          there is none: the one lookup both upload actions (`upload.create`, `upload.create_resumable`) start with.
 * Boundary: reads the registry only, through `bucketByKey`; internal to this package. Only buckets gen registered are
 *           found, so a client can never reach a class gen did not list, and the refusal names no bucket.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 20 and 22); ADR 0222 (decision 2).
 */
import { NotFoundError } from "@stackra/errors";

import { bucketByKey } from "#core/functions/bucket-by-key.function";
import type { BucketClass } from "#core/types/bucket-class.type";

/**
 * The bucket registered under `key`; for `null`, the member's only registered bucket.
 *
 * @throws NotFoundError when no registered bucket has the key, or `key` is `null` and the member has none or several.
 * @example
 * const bucket = registeredBucket(input.bucket); // ProductImagesBucket, or a 404 for the client
 */
export function registeredBucket(key: string | null): BucketClass {
  const bucket = bucketByKey(key);
  if (bucket === undefined) throw NotFoundError.create();
  return bucket;
}
