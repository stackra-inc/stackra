/**
 * Stackra file contract:
 * Purpose: `queryCallOf`, the cache key `[Query.key, input]` and the fetch of one read through the client transport,
 *          shared by `useQuery`'s observer options, `useLazyQuery`'s press and `useQueryClient().fetch`, so all three
 *          read and fill the same cache entry the same way.
 * Boundary: internal to the read hooks; not exported from an entry. The fetch passes TanStack's abort signal on; the
 *           transport decodes the answer with the query's output schema. A cursor list keys and calls its pages itself
 *           (`infiniteObserverOptionsOf`).
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); ADR 0260 (decision 4).
 */
import type { ClientTransport } from "#contracts/ports/client-transport.port";
import { clientRequest } from "#core/functions/client-request.function";
import { queryKeyOf } from "#core/functions/query-key-of.function";
import type { QueryRef } from "#core/types/query-ref.type";
import type { RefInput } from "#core/types/ref-input.type";
import type { RefOutput } from "#core/types/ref-output.type";
import type { UseQueryInput } from "#core/types/use-query-input.type";

/**
 * The cache key and the fetch of `query` for `input`, to spread into TanStack's query options.
 *
 * @example
 * client.fetchQuery({ ...queryCallOf(transport, FindVoucherQuery, { code }), staleTime: 0 });
 */
export function queryCallOf<Q extends QueryRef>(
  transport: ClientTransport,
  query: Q,
  // A press and `useQueryClient().fetch` pass a whole `RefInput`; `useQuery` may pass a `UseQueryInput` whose route
  // param is still waiting (its observer stays disabled, so that input is never sent). Both are named: for a generic
  // `Q` TypeScript cannot see that a `RefInput<Q>` is a `UseQueryInput<Q>` (a deferred conditional type).
  input: RefInput<Q> | UseQueryInput<Q>,
): {
  readonly queryKey: readonly [string, unknown];
  readonly queryFn: (context: { readonly signal: AbortSignal }) => Promise<RefOutput<Q>>;
} {
  return {
    queryKey: queryKeyOf(query, input),
    queryFn: ({ signal }) =>
      transport.send(clientRequest(query, input, { signal })) as Promise<RefOutput<Q>>,
  };
}
