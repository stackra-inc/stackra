/**
 * Stackra file contract:
 * Purpose: `QueryRetry`, how often a failed read is tried again, per hook.
 * Boundary: a type only; unset, a read follows the server-state cache's `retry` (`QueryConfig`). A count is the number
 *           of retries after the first try; a function decides per failure.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core).
 */
import type { ClientError } from "#core/types/client-error.type";

/** `false` never retries, `true` retries forever, a number retries that often, a function decides per failure. */
export type QueryRetry = boolean | number | ((failureCount: number, error: ClientError) => boolean);
