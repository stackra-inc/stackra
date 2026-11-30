/**
 * Stackra file contract:
 * Purpose: `UseLazyQueryOptions`, the second argument of `useLazyQuery`: whether a press may reuse a fresh cached
 *          answer, when it may fetch, and how a failed fetch is retried.
 * Boundary: a type only. A lazy read does not retry unless `retry` says so: the person who pressed is waiting.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core).
 */
import type { ReadPolicy } from "#core/types/read-policy.type";

/** Options of one `useLazyQuery`. */
export interface UseLazyQueryOptions extends ReadPolicy {
  /** Answers from the cache while its answer is fresh per `QueryConfig`; otherwise every press fetches. */
  readonly reuseCached?: boolean;
}
