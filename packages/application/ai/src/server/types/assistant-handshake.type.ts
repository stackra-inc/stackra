/**
 * Stackra file contract:
 * Purpose: `AssistantHandshake`, what the host knows about a connection when it hands it to the server: the caller
 *          its session cookie authenticated (if any) and the request's `Origin`.
 * Boundary: a type only. A cookie-authenticated socket must come from an allowed origin (cross-site WebSocket
 *           hijacking); a socket without a caller must sign in with a ticket in its first `hello`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28 and the amendment of 2026-12-05: the `Origin` check and the ticket).
 */
import type { AssistantCaller } from "#server/types/assistant-caller.type";

/** What the host knows about a new connection. */
export interface AssistantHandshake {
  /** The caller the session cookie authenticated; absent when the connection signs in with a ticket. */
  readonly caller?: AssistantCaller | undefined;

  /** The request's `Origin` header; absent for a native app. */
  readonly origin?: string | undefined;
}
