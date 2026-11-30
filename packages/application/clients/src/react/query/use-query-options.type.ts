/**
 * Stackra file contract:
 * Purpose: `UseQueryOptions<T>`, the third argument of `useQuery`: whether it runs, whether it refetches when the screen
 *          regains focus, whether the previous answer stays while a new input loads, when it may fetch, how it
 *          retries, and an answer to start from.
 * Boundary: a type only; anything unset follows `QueryConfig`. `T` is the query's output, so `initialData` is typed;
 *           it defaults to `unknown` so `UseQueryOptions` alone still names the options of any `useQuery`.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core).
 */
import type { ReadPolicy } from "#core/types/read-policy.type";

/** Options of one `useQuery`; `T` is the answer. */
export interface UseQueryOptions<T = unknown> extends ReadPolicy {
  /** Runs the query only while true (a search shorter than its minimum). */
  readonly enabled?: boolean;

  /** Refetches a stale answer when the window or the app regains focus. */
  readonly refetchOnFocus?: boolean;

  /** Keeps the previous input's answer on screen while the new one loads (a search box). */
  readonly keepPreviousData?: boolean;

  /**
   * An answer to start from when nothing is cached (a copy kept on the device): written to the cache, so it renders
   * at once and is refetched when stale. A function runs once, when the cache entry is created; `undefined` starts
   * empty.
   */
  readonly initialData?: T | (() => T | undefined);

  /** When `initialData` was fetched (epoch milliseconds), so its staleness counts from then; now when unset. */
  readonly initialDataUpdatedAt?: number;
}
