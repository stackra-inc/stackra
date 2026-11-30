/**
 * Stackra file contract:
 * Purpose: `ReadPolicy`, the fetch options every read hook takes: when it may fetch (`networkMode`) and how a failed
 *          fetch is tried again (`retry`, `retryDelay`), a cursor list's page fetch included.
 * Boundary: a type only; anything unset follows the server-state cache's `QueryConfig`.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core).
 */
import type { NetworkMode } from "#contracts/enums/network-mode.enum";
import type { QueryRetry } from "#core/types/query-retry.type";
import type { QueryRetryDelay } from "#core/types/query-retry-delay.type";

/** How one read fetches. */
export interface ReadPolicy {
  /** When it may fetch: online only (the default), always, or offline first. */
  readonly networkMode?: NetworkMode;

  /** How often a failed fetch is tried again. */
  readonly retry?: QueryRetry;

  /** How long it waits before the next try. */
  readonly retryDelay?: QueryRetryDelay;
}
