/**
 * Stackra file contract:
 * Purpose: `useQuery`, a consumed query's answer in a component: cached by `[Query.key, input]` in the server-state
 *          cache, fetched through the client transport, refetched on focus per config, and kept live when the query
 *          declares `invalidateOn`. A read addressed by more than one argument (`/athletes/:athleteId/terms/:termId`)
 *          takes them all as input fields: each is in the key and the call, and the hook waits, sending nothing, until
 *          every `:param` of the route is present. A read may start from a kept answer (`initialData`), fetch in
 *          another network mode, and retry per hook.
 * Boundary: TanStack Query core's observer under `useSyncExternalStore`; no `@tanstack/react-query`. The input is
 *           validated when the fetch runs, so a disabled query may hold an input that would be refused. Live queries
 *           share one subscription per query through `ServerStateCache.watch`. While a `:param` is `null`, `undefined`
 *           or empty the query is disabled (pending, not loading), whatever `enabled` says.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); ADR 0260 (decision 4, amendment of 2026-11-30); owner decision R-25
 *                     (live queries).
 */
import { notifyManager, QueryObserver } from "@tanstack/query-core";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import type { UseQueryInput } from "#core/types/use-query-input.type";
import type { QueryRef } from "#core/types/query-ref.type";
import type { RefOutput } from "#core/types/ref-output.type";
import { queryObserverOptionsOf } from "#react/query/query-observer-options-of.function";
import type { UseQueryOptions } from "#react/query/use-query-options.type";
import type { UseQueryResult } from "#react/query/use-query-result.type";
import { useClientRuntime } from "#react/runtime/use-client-runtime";

/**
 * The answer of `query` for `input`; it waits while a route `:param` of the input is not there yet.
 *
 * @throws Error outside a `ContainerProvider` whose container binds `ClientTransport` and `ServerStateCache`.
 * @example
 * const kpis = useQuery(OrderKpisQuery, { range: TimeRange.Today });
 * if (kpis.error) return <ErrorState error={kpis.error} onRetry={() => kpis.refetch()} />;
 * // GET /app/athletes/:athleteId/term-review: waits until an athlete is picked
 * const review = useQuery(TermReviewQuery, { athleteId: picked ?? null, period });
 */
export function useQuery<Q extends QueryRef>(
  query: Q,
  input: UseQueryInput<Q>,
  options: UseQueryOptions<RefOutput<Q>> = {},
): UseQueryResult<RefOutput<Q>> {
  const { transport, cache } = useClientRuntime();
  const observerOptions = queryObserverOptionsOf(transport, query, input, options);
  const [observer] = useState(() => new QueryObserver(cache.client, observerOptions));
  useEffect(() => {
    observer.setOptions(observerOptions);
  });
  useEffect(() => cache.watch(query), [cache, query]);
  useSyncExternalStore(
    useCallback(
      (onChange: () => void) => observer.subscribe(notifyManager.batchCalls(onChange)),
      [observer],
    ),
    () => observer.getCurrentResult(),
    () => observer.getCurrentResult(),
  );
  const result = observer.getOptimisticResult(cache.client.defaultQueryOptions(observerOptions));
  return {
    data: result.data,
    error: result.error,
    isPending: result.isPending,
    isLoading: result.isLoading,
    isFetching: result.isFetching,
    refetch: () => observer.refetch(),
  };
}
