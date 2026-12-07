/**
 * Stackra file contract:
 * Purpose: `UseQueryInput<Q>`, what `useQuery` takes for a query: its input as a caller writes it (`RefInput`), where
 *          each field the route's path names (`:athleteId`) may also be `null` or `undefined` while the screen does not
 *          have it yet. The hook waits until every such field is present. Named for the hook, apart from
 *          @stackra/panel's `QueryInput` (a server query class's input), so each exported name has one home.
 * Boundary: a type only. A query without a route, or whose route path is typed only as `string`, takes its plain
 *           `RefInput`; a field outside the path keeps its own type.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (decision 4, amendment of 2026-11-30: reads addressed by more than one argument).
 */
import type { PathParams } from "#core/types/path-params.type";
import type { QueryRef } from "#core/types/query-ref.type";
import type { RefInput } from "#core/types/ref-input.type";

/** The route path of `Q`, `string` when it has none or it is not a literal. */
type PathOf<Q extends QueryRef> =
  NonNullable<Q["endpoint"]> extends { readonly path: infer Path extends string } ? Path : string;

/** `Input` with each of `Names` also allowed to be absent for now. */
type Awaiting<Input, Names extends string> = [Names] extends [never]
  ? Input
  : {
      [Field in keyof Input]: Field extends Names ? Input[Field] | null | undefined : Input[Field];
    };

/** The input `useQuery` takes for `Q`. */
export type UseQueryInput<Q extends QueryRef> = Awaiting<RefInput<Q>, PathParams<PathOf<Q>>>;
