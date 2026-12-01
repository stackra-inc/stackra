/**
 * Stackra file contract:
 * Purpose: `EncoreBucketRow`, one bucket of a service as `encoreBucketsOf` lists it: its key, its declaring
 *          `.bucket.ts` class and whether its files are public.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0222 (decisions 2 to 4); STA-2935.
 */

/** One bucket of a service. */
export type EncoreBucketRow = {
  /** The bucket key (`catalogue.product_images`), the subject of its Encore resource. */
  readonly key: string;
  /** The declaring `.bucket.ts` class. */
  readonly class: string;
  /** Whether its files are served publicly (`BucketVisibility.Public`). */
  readonly public: boolean;
};
