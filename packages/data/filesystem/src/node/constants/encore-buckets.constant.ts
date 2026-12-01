/**
 * Stackra file contract:
 * Purpose: `ENCORE_BUCKETS`, the process-wide slot the generated Encore buckets file fills: each declared bucket's key
 *          (`catalogue.product_images`) to the calls of the Encore bucket behind it.
 * Boundary: module state, written only through `provideEncoreBuckets` and read only by `ProvidedEncoreBucketDriver`;
 *           never exported from an entry. Empty until the generated `buckets.ts` runs.
 * Runtime: node
 * Governing contract: ADR 0124 (Encore is generated); ADR 0465; STA-2935.
 */
import type { EncoreBucketCalls } from "#node/types/encore-bucket-calls.type";

/** The provided buckets, by bucket key. */
export const ENCORE_BUCKETS: { buckets: ReadonlyMap<string, EncoreBucketCalls> } = {
  buckets: new Map(),
};
