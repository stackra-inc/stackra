/**
 * Stackra file contract:
 * Purpose: `waitingParams`, the `:params` of a query's route that its input does not hold yet (`null`, `undefined` or
 *          empty text), so `useQuery` waits instead of sending a call it cannot address.
 * Boundary: pure; internal to the hooks, not exported from an entry. A query without a route waits for nothing. The
 *           param names are read as `httpCall` reads them, so a call the hook lets through always finds its params.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (decision 4, amendment of 2026-11-30: reads addressed by more than one argument).
 */
import type { QueryRef } from "#core/types/query-ref.type";

/** A route `:param`, as `httpCall` fills it. */
const PARAM = /:([A-Za-z][A-Za-z0-9]*)/g;

/**
 * The route params of `query` that `input` lacks, in path order.
 *
 * @example
 * waitingParams(TermReviewQuery, { athleteId: null, termId: "trm_1" }); // ["athleteId"]
 */
export function waitingParams(query: QueryRef, input: unknown): readonly string[] {
  const path = query.endpoint?.path;
  if (path === undefined) return [];
  const fields: Readonly<Record<string, unknown>> =
    typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
  const waiting: string[] = [];
  for (const [, name] of path.matchAll(PARAM)) {
    const value = name === undefined ? undefined : fields[name];
    if (name !== undefined && (value === undefined || value === null || value === ""))
      waiting.push(name);
  }
  return waiting;
}
