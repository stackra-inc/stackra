/**
 * Stackra file contract:
 * Purpose: `queryTarget`, one input of a query as a `QueryTarget`, typed by the query's input, so a write refreshes
 *          the record it changed and leaves the other cached inputs alone.
 * Boundary: builds a value only; `refreshQueries` keys it as `[Query.key, input]`, the key `useQuery` caches under.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); ADR 0260 (decision 4).
 */
import type { QueryRef } from "#core/types/query-ref.type";
import type { QueryTarget } from "#core/types/query-target.type";
import type { RefInput } from "#core/types/ref-input.type";

/**
 * The cached answer of `query` for `input`, as something a write makes stale.
 *
 * @example
 * useAction(CancelOrderAction, { refreshFrom: (order) => [queryTarget(GetOrderQuery, { orderId: order.id })] });
 */
export function queryTarget<Q extends QueryRef>(query: Q, input: RefInput<Q>): QueryTarget {
  return { query, input };
}
