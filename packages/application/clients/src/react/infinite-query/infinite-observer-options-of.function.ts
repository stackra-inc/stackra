/**
 * Stackra file contract:
 * Purpose: `infiniteObserverOptionsOf`, the TanStack infinite observer options of one `useInfiniteQuery`: its key
 *          `[Query.key, input, "pages"]`, each page called with the input plus the previous page's cursor, and each
 *          option the caller set.
 * Boundary: internal to `useInfiniteQuery`; not exported from an entry. The first page is fetched without a cursor; the
 *           next cursor comes from `getNextCursor`, else the page's `nextCursor` while `hasMore` is true.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); the HTTP conventions rule (cursor pagination).
 */
import type { InfiniteData, InfiniteQueryObserverOptions, QueryKey } from "@tanstack/query-core";

import type { ClientTransport } from "#contracts/ports/client-transport.port";
import { clientRequest } from "#core/functions/client-request.function";
import { queryKeyOf } from "#core/functions/query-key-of.function";
import type { ClientError } from "#core/types/client-error.type";
import type { QueryRef } from "#core/types/query-ref.type";
import type { RefInput } from "#core/types/ref-input.type";
import type { RefOutput } from "#core/types/ref-output.type";
import type { UseInfiniteQueryOptions } from "#react/infinite-query/use-infinite-query-options.type";
import { fetchPolicyOf } from "#react/query/fetch-policy-of.function";

/** A `Page.of(...)` page's next cursor: `nextCursor` while `hasMore` is true. */
function nextCursorOf(page: unknown): string | undefined {
  if (typeof page !== "object" || page === null) return undefined;
  const { hasMore, nextCursor } = page as {
    readonly hasMore?: unknown;
    readonly nextCursor?: unknown;
  };
  return hasMore === true && typeof nextCursor === "string" ? nextCursor : undefined;
}

/**
 * The infinite observer options of `query` for `input`.
 *
 * @example
 * new InfiniteQueryObserver(cache.client, infiniteObserverOptionsOf(transport, ListInboxQuery, { limit: 20 }, {}));
 */
export function infiniteObserverOptionsOf<Q extends QueryRef>(
  transport: ClientTransport,
  query: Q,
  input: RefInput<Q>,
  options: UseInfiniteQueryOptions<RefOutput<Q>>,
): InfiniteQueryObserverOptions<
  RefOutput<Q>,
  ClientError,
  InfiniteData<RefOutput<Q>, string | undefined>,
  QueryKey,
  string | undefined
> {
  const getNextCursor = options.getNextCursor ?? nextCursorOf;
  return {
    queryKey: [...queryKeyOf(query, input), "pages"],
    // The transport decodes each page with the query's output schema.
    queryFn: ({ pageParam, signal }) =>
      transport.send(
        clientRequest(
          query,
          pageParam === undefined ? input : { ...(input as object), cursor: pageParam },
          { signal },
        ),
      ) as Promise<RefOutput<Q>>,
    initialPageParam: undefined,
    getNextPageParam: (page) => getNextCursor(page),
    enabled: options.enabled ?? true,
    ...(options.refetchOnFocus === undefined
      ? {}
      : { refetchOnWindowFocus: options.refetchOnFocus }),
    ...fetchPolicyOf(options),
  };
}
