/**
 * Stackra file contract:
 * Purpose: `queryObserverOptionsOf`, the TanStack observer options of one `useQuery`: its key `[Query.key, input]`
 *          (every argument of the read, path params and filters alike, is in it), the call through the transport, the
 *          gate that keeps the query disabled while a route `:param` of the input is not there yet, and each option
 *          the caller set.
 * Boundary: internal to `useQuery`; not exported from an entry. An unset option is left out, so `QueryConfig` applies.
 *           `enabled: false` from the caller always wins; the param gate only adds to it.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); ADR 0260 (decision 4, amendment of 2026-11-30: reads addressed by
 *                     more than one argument).
 */
import { keepPreviousData } from "@tanstack/query-core";
import type { QueryObserverOptions } from "@tanstack/query-core";

import type { ClientTransport } from "#contracts/ports/client-transport.port";
import { clientRequest } from "#core/functions/client-request.function";
import { queryKeyOf } from "#core/functions/query-key-of.function";
import { waitingParams } from "#core/functions/waiting-params.function";
import type { ClientError } from "#core/types/client-error.type";
import type { QueryRef } from "#core/types/query-ref.type";
import type { RefOutput } from "#core/types/ref-output.type";
import type { UseQueryInput } from "#core/types/use-query-input.type";
import { fetchPolicyOf } from "#react/query/fetch-policy-of.function";
import type { UseQueryOptions } from "#react/query/use-query-options.type";

/**
 * The observer options of `query` for `input`.
 *
 * @example
 * new QueryObserver(cache.client, queryObserverOptionsOf(transport, OrderKpisQuery, { range }, { retry: 1 }));
 */
export function queryObserverOptionsOf<Q extends QueryRef>(
  transport: ClientTransport,
  query: Q,
  input: UseQueryInput<Q>,
  options: UseQueryOptions<RefOutput<Q>>,
): QueryObserverOptions<RefOutput<Q>, ClientError> {
  return {
    queryKey: queryKeyOf(query, input),
    // The transport decodes the answer with the query's output schema.
    queryFn: ({ signal }) =>
      transport.send(clientRequest(query, input, { signal })) as Promise<RefOutput<Q>>,
    // A call is addressed by its route params: until each is there, there is nothing to send.
    enabled: (options.enabled ?? true) && waitingParams(query, input).length === 0,
    ...(options.refetchOnFocus === undefined
      ? {}
      : { refetchOnWindowFocus: options.refetchOnFocus }),
    ...(options.keepPreviousData === true ? { placeholderData: keepPreviousData } : {}),
    ...fetchPolicyOf(options),
    ...(options.initialData === undefined ? {} : { initialData: options.initialData }),
    ...(options.initialDataUpdatedAt === undefined
      ? {}
      : { initialDataUpdatedAt: options.initialDataUpdatedAt }),
  };
}
