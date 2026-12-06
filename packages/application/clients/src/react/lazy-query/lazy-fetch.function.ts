/**
 * Stackra file contract:
 * Purpose: `lazyFetch`, one press of a lazy read: fetches `query` for `input` through the transport into the
 *          server-state cache under `[Query.key, input]`, so a `useQuery` of the same input shares the answer.
 * Boundary: internal to `useLazyQuery`; not exported from an entry. TanStack `fetchQuery`: a concurrent press of the same
 *           input shares one request. Without `reuseCached` every press fetches; without `retry` nothing is retried, whatever
 *           the cache's default `retry` is.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); ADR 0260 (decision 4).
 */
import type { QueryClient } from "@tanstack/query-core";

import type { ClientTransport } from "#contracts/ports/client-transport.port";
import { clientRequest } from "#core/functions/client-request.function";
import { queryKeyOf } from "#core/functions/query-key-of.function";
import type { ClientError } from "#core/types/client-error.type";
import type { QueryRef } from "#core/types/query-ref.type";
import type { RefInput } from "#core/types/ref-input.type";
import type { RefOutput } from "#core/types/ref-output.type";
import type { UseLazyQueryOptions } from "#react/lazy-query/use-lazy-query-options.type";
import { fetchPolicyOf } from "#react/query/fetch-policy-of.function";

/** What a press uses. */
interface LazyRuntime {
  readonly transport: ClientTransport;
  readonly client: QueryClient;
}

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
    queryKey: queryKeyOf(query, input),
    // The transport decodes the answer with the query's output schema.
    queryFn: ({ signal }) =>
      runtime.transport.send(clientRequest(query, input, { signal })) as Promise<RefOutput<Q>>,
    ...(options.reuseCached === true ? {} : { staleTime: 0 }),
    ...fetchPolicyOf(options),
    // The cache's default `retry` (3 in `QueryConfig`) is for background reads; a press does not inherit it.
    retry: options.retry ?? false,
  });
}
