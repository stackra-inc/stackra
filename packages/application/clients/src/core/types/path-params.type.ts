/**
 * Stackra file contract:
 * Purpose: `PathParams<Path>`, the names of the `:params` of a route path as a union
 *          (`PathParams<"/app/athletes/:athleteId/terms/:termId">` is `"athleteId" | "termId"`), so a query's hook knows
 *          which of its input fields address the call.
 * Boundary: a type only. A path typed only as `string` (not a literal) has no known params: the union is `never`. A
 *           param name is the run of characters after `:` up to the next `/`, as `httpCall` reads it.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (decision 4, amendment of 2026-11-30: reads addressed by more than one argument).
 */

/** The `:param` names of `Path`. */
export type PathParams<Path extends string> = string extends Path
  ? never
  : Path extends `${string}:${infer Rest}`
    ? Rest extends `${infer Name}/${infer Tail}`
      ? Name | PathParams<`/${Tail}`>
      : Rest
    : never;
