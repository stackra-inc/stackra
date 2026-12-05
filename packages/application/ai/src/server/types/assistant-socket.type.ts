/**
 * Stackra file contract:
 * Purpose: `AssistantSocket`, what the assistant server writes to: one connected client's socket (a WebSocket, a
 *          Durable Object's hibernating socket, or the SSE stream the server builds), with `send` for one text frame
 *          and `close` with a code.
 * Boundary: a type only. The host adapts its own socket library to it and feeds each inbound frame to the
 *           connection `accept` returns; the server never imports a socket library, so the entry stays light.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 13 and 28).
 */

/** One client's socket, as the server sees it. */
export interface AssistantSocket {
  /** Writes one text frame (a JSON server message). */
  readonly send: (data: string) => void;

  /** Closes the socket with `code` (a refusal close code from `AssistantRefusal`, or 1000). */
  readonly close: (code: number, reason?: string) => void;
}
