/**
 * Stackra file contract:
 * Purpose: `lazyFetch`, one press of a lazy read: fetches `query` for `input` through the transport into the
 *          server-state cache under `[Query.key, input]`, so a `useQuery` of the same input shares the answer.
 * Boundary: internal to `useLazyQuery`; not exported from an entry. The key and the call are `queryCallOf`'s, as
 *           `useQuery`'s are. TanStack `fetchQuery`: a concurrent press of the same input shares one request. Without
 *           `reuseCached` every press fetches; without `retry` nothing is retried, whatever the cache's default `retry`
 *           is.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); ADR 0260 (decision 4).
 */
import type { ClientError } from "#core/types/client-error.type";
import type { QueryRef } from "#core/types/query-ref.type";
import type { RefInput } from "#core/types/ref-input.type";
import type { RefOutput } from "#core/types/ref-output.type";
import type { LazyRuntime } from "#react/lazy-query/lazy-runtime.type";
import type { UseLazyQueryOptions } from "#react/lazy-query/use-lazy-query-options.type";
import { fetchPolicyOf } from "#react/query/fetch-policy-of.function";
import { queryCallOf } from "#react/query/query-call-of.function";

/**
 * The answer of `query` for `input`, fetched now.
 *
 * @throws ClientError the producer's refusal, an invalid input or a transport error.
 * @example
 * const slots = await lazyFetch({ transport, client }, ListFreeSlotsQuery, { courtId }, {});
 */
export function lazyFetch<Q extends QueryRef>(
  runtime: LazyRuntime,
  query: Q,
  input: RefInput<Q>,
  options: UseLazyQueryOptions,
): Promise<RefOutput<Q>> {
  return runtime.client.fetchQuery<RefOutput<Q>, ClientError>({
    ...queryCallOf(runtime.transport, query, input),
    ...(options.reuseCached === true ? {} : { staleTime: 0 }),
    ...fetchPolicyOf(options),
    // The cache's default `retry` (3 in `QueryConfig`) is for background reads; a press does not inherit it.
    retry: options.retry ?? false,
  });
}
