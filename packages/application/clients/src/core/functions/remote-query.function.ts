/**
 * Stackra file contract:
 * Purpose: `remoteQuery`, the descriptor of a producer's query in a service's generated client
 *          (`export const QuotePriceQuery = remoteQuery("pricing.price.quote@1", {...})`), which a `ServiceClient`
 *          member wraps and a test fakes with `fake.on(QuotePriceQuery)`.
 * Boundary: the service form of `queryRef`: `endpoint` names the route that `queryRef` calls `http`. The route path
 *           gen writes is a literal, so the ref's type carries it and `useQuery` lets its `:params` wait
 *           (`UseQueryInput`).
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (decisions 3, 4 and 6; amendment of 2026-11-30).
 */
import { queryRef } from "#core/functions/query-ref.function";
import type { QueryRef } from "#core/types/query-ref.type";
import type { RefSchema } from "#core/types/ref-schema.type";
import type { RemoteCallOptions } from "#core/types/remote-call-options.type";
import type { SchemaOf } from "#core/types/schema-of.type";

/**
 * A producer's query descriptor.
 *
 * @throws RangeError when `key` is not a call key.
 * @example
 * export const QuotePriceQuery = remoteQuery("pricing.price.quote@1", {
 *   input: QuoteInput$,
 *   output: QuoteOutput$,
 *   endpoint: { method: HttpMethod.Get, path: "/app/prices/quote" },
 * });
 */
export function remoteQuery<I extends RefSchema, O extends RefSchema, Path extends string = string>(
  key: string,
  options: RemoteCallOptions<I, O, Path>,
): QueryRef<SchemaOf<I>, SchemaOf<O>, Path> {
  const { endpoint, ...schemas } = options;
  return queryRef(key, endpoint === undefined ? schemas : { ...schemas, http: endpoint });
}
