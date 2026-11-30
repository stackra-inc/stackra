/**
 * Stackra file contract:
 * Purpose: `QueryTarget`, what a write makes stale: a query ref (every cached input of it) or one query with one
 *          input (`queryTarget(GetOrderQuery, { orderId })`).
 * Boundary: a type only; `refreshQueries` turns it into a TanStack key prefix.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); ADR 0260 (decision 4).
 */
import type { QueryRef } from "#core/types/query-ref.type";

/** A query, or one input of it, whose cached answers a write makes stale. */
export type QueryTarget = QueryRef | { readonly query: QueryRef; readonly input: unknown };
