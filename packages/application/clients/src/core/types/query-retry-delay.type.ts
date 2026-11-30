/**
 * Stackra file contract:
 * Purpose: `QueryRetryDelay`, how long a failed read waits before it is tried again, per hook.
 * Boundary: a type only; unset, a read follows the server-state cache's backoff.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core).
 */
import type { ClientError } from "#core/types/client-error.type";

/** Milliseconds before the next try, fixed or per failure. */
export type QueryRetryDelay = number | ((failureCount: number, error: ClientError) => number);
