/**
 * Stackra file contract:
 * Purpose: `UseLazyQueryResult<T>`, what `useLazyQuery` returns: `fetch(input)` and the state of the latest press.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core).
 */
import type { ClientError } from "#core/types/client-error.type";

/** A read that runs on a press; `I` is its input, `T` its answer. */
export interface UseLazyQueryResult<I, T> {
  /**
   * Fetches the answer for `input` now, caches it under `[Query.key, input]` and resolves it.
   *
   * @throws ClientError the producer's refusal, an invalid input or a transport error.
   */
  readonly fetch: (input: I) => Promise<T>;

  /** The answer of the latest press, once it arrived; `undefined` before. */
  readonly data: T | undefined;

  /** The error of the latest press; `null` otherwise. */
  readonly error: ClientError | null;

  /** True while the latest press is fetching. */
  readonly isFetching: boolean;

  /** Forgets the latest press's answer and error (the cache keeps the answer). */
  readonly reset: () => void;
}
