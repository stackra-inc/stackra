/**
 * Stackra file contract:
 * Purpose: `useLazyQuery`, a consumed query a component runs on a press instead of on mount (check availability, look
 *          up a code): `fetch(input)` sends it, caches the answer under `[Query.key, input]` and resolves it, and the
 *          hook keeps the latest press's answer, error and progress.
 * Boundary: nothing is fetched on render. Only the latest press updates the state, so a slow earlier answer never
 *           overwrites a newer one; every press still resolves its own answer. The error is any `ClientError`, kept
 *           and rejected.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); ADR 0260 (decision 4).
 */
import { useCallback, useRef, useState } from "react";

import type { ClientError } from "#core/types/client-error.type";
import type { QueryRef } from "#core/types/query-ref.type";
import type { RefInput } from "#core/types/ref-input.type";
import type { RefOutput } from "#core/types/ref-output.type";
import { lazyFetch } from "#react/lazy-query/lazy-fetch.function";
import type { UseLazyQueryOptions } from "#react/lazy-query/use-lazy-query-options.type";
import type { UseLazyQueryResult } from "#react/lazy-query/use-lazy-query-result.type";
import { useClientRuntime } from "#react/runtime/use-client-runtime";

/** The state of the latest press. */
interface LazyState<T> {
  readonly data: T | undefined;
  readonly error: ClientError | null;
  readonly isFetching: boolean;
}

/**
 * `query`, fetched when the component asks.
 *
 * @throws Error outside a `ContainerProvider` whose container binds `ClientTransport` and `ServerStateCache`.
 * @example
 * const lookup = useLazyQuery(FindVoucherQuery);
 * <Button isDisabled={lookup.isFetching} onPress={() => lookup.fetch({ code })} />
 */
export function useLazyQuery<Q extends QueryRef>(
  query: Q,
  options: UseLazyQueryOptions = {},
): UseLazyQueryResult<RefInput<Q>, RefOutput<Q>> {
  const { transport, cache } = useClientRuntime();
  const [state, setState] = useState<LazyState<RefOutput<Q>>>({
    data: undefined,
    error: null,
    isFetching: false,
  });
  const latest = useRef(0);
  const { reuseCached, networkMode, retry, retryDelay } = options;
  const fetch = useCallback(
    async (input: RefInput<Q>) => {
      latest.current += 1;
      const press = latest.current;
      setState((previous) => ({ ...previous, error: null, isFetching: true }));
      try {
        const data = await lazyFetch({ transport, client: cache.client }, query, input, {
          ...(reuseCached === undefined ? {} : { reuseCached }),
          ...(networkMode === undefined ? {} : { networkMode }),
          ...(retry === undefined ? {} : { retry }),
          ...(retryDelay === undefined ? {} : { retryDelay }),
        });
        if (press === latest.current) setState({ data, error: null, isFetching: false });
        return data;
      } catch (failureError) {
        if (press === latest.current)
          setState({ data: undefined, error: failureError as ClientError, isFetching: false });
        throw failureError;
      }
    },
    [query, transport, cache, reuseCached, networkMode, retry, retryDelay],
  );
  const reset = useCallback(() => {
    latest.current += 1;
    setState({ data: undefined, error: null, isFetching: false });
  }, []);
  return { fetch, reset, ...state };
}
