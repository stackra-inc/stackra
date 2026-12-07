/**
 * Stackra file contract:
 * Purpose: `LazyRuntime`, what one press of a lazy read uses: the client transport that sends the call and the
 *          server-state cache's TanStack client that keeps the answer.
 * Boundary: a type only; internal to `useLazyQuery` and `lazyFetch`, not exported from an entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); ADR 0260 (decision 4).
 */
import type { QueryClient } from "@tanstack/query-core";

import type { ClientTransport } from "#contracts/ports/client-transport.port";

/** What a press uses. */
export interface LazyRuntime {
  /** Sends the call. */
  readonly transport: ClientTransport;

  /** Keeps the answer under `[Query.key, input]`. */
  readonly client: QueryClient;
}
