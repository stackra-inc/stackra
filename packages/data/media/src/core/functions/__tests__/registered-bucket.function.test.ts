/**
 * Stackra file contract:
 * Purpose: unit tests of `registeredBucket`: a registered key (or `null` with one bucket) answers its class, and a key
 *          no bucket has (or `null` with none) is a `NotFoundError`, the 404 both upload actions answer.
 * Boundary: test only; the process-wide registry is cleared after each test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0294 (decisions 20 and 22).
 */
import { NotFoundError } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";

import { Bucket } from "#core/bases/bucket.base";
import { BUCKET_REGISTRY } from "#core/constants/bucket-registry.constant";
import { BucketVisibility } from "#core/enums/bucket-visibility.enum";
import { MediaType } from "#core/enums/media-type.enum";
import { registerBuckets } from "#core/functions/register-buckets.function";
import { registeredBucket } from "#core/functions/registered-bucket.function";

/** A private bucket of PDFs, the only one registered in these tests. */
class InvoicesBucket extends Bucket({
  visibility: BucketVisibility.Private,
  maxBytes: 1024,
  accept: [MediaType.Pdf],
}) {}

afterEach(() => {
  BUCKET_REGISTRY.clear();
});

describe("registeredBucket", () => {
  it("answers the class registered under the key, and the only one for null", () => {
    registerBuckets([{ type: InvoicesBucket, key: "billing.invoices" }]);
    expect(registeredBucket("billing.invoices")).toBe(InvoicesBucket);
    expect(registeredBucket(null)).toBe(InvoicesBucket);
  });

  it("refuses a key no bucket has, and null with no bucket, as not found", () => {
    expect(() => registeredBucket(null)).toThrow(NotFoundError);
    registerBuckets([{ type: InvoicesBucket, key: "billing.invoices" }]);
    expect(() => registeredBucket("catalogue.product_images")).toThrow(NotFoundError);
  });
});
