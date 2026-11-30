/**
 * Stackra file contract:
 * Purpose: `useInfiniteQuery`, a cursor-paginated consumed query in a component: each page is the query called with
 *          the input plus the previous page's cursor, all pages cached together under the query's key. A failed page
 *          is retried per the hook's `retry`, and the network mode is the hook's.
 * Boundary: TanStack Query core's infinite observer under `useSyncExternalStore`. The first page is fetched without a
 *           cursor; the next cursor comes from `getNextCursor`, else the page's `nextCursor` while `hasMore` is true.
 *           Live like `useQuery` when the query declares `invalidateOn`.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); the HTTP conventions rule (cursor pagination); owner decision R-25.
 */
import { InfiniteQueryObserver, notifyManager } from "@tanstack/query-core";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import type { QueryRef } from "#core/types/query-ref.type";
import type { RefInput } from "#core/types/ref-input.type";
import type { RefOutput } from "#core/types/ref-output.type";
import { infiniteObserverOptionsOf } from "#react/infinite-query/infinite-observer-options-of.function";
import type { UseInfiniteQueryOptions } from "#react/infinite-query/use-infinite-query-options.type";
import type { UseInfiniteQueryResult } from "#react/infinite-query/use-infinite-query-result.type";
import { useClientRuntime } from "#react/runtime/use-client-runtime";

/**
 * The pages of `query` for `input`.
 *
 * @throws Error outside a `ContainerProvider` whose container binds `ClientTransport` and `ServerStateCache`.
 * @example
 * const inbox = useInfiniteQuery(ListInboxMessagesQuery, { limit: 20 }, { retry: 2 });
 * const entries = inbox.pages.flatMap((page) => page.items);
 */
export function useInfiniteQuery<Q extends QueryRef>(
  query: Q,
  input: RefInput<Q>,
  options: UseInfiniteQueryOptions<RefOutput<Q>> = {},
): UseInfiniteQueryResult<RefOutput<Q>> {
  const { transport, cache } = useClientRuntime();
  const observerOptions = infiniteObserverOptionsOf(transport, query, input, options);
  const [observer] = useState(() => new InfiniteQueryObserver(cache.client, observerOptions));
  useEffect(() => {
    observer.setOptions(observerOptions);
  });
  useEffect(() => cache.watch(query), [cache, query]);
  const result = useSyncExternalStore(
    useCallback(
      (onChange: () => void) => observer.subscribe(notifyManager.batchCalls(onChange)),
      [observer],
    ),
    () => observer.getCurrentResult(),
    () => observer.getCurrentResult(),
  );
  return {
    data: result.data,
    pages: result.data?.pages ?? [],
    error: result.error,
    isPending: result.isPending,
    isLoading: result.isLoading,
    isFetching: result.isFetching,
    isFetchingNextPage: result.isFetchingNextPage,
    hasNextPage: result.hasNextPage,
    fetchNextPage: () => observer.fetchNextPage(),
    refetch: () => observer.refetch(),
  };
}
