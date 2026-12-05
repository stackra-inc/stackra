/**
 * Stackra file contract:
 * Purpose: `SocketLike`, the part of a WebSocket the socket transport uses: its ready state, `send`, `close` and
 *          `addEventListener` for its four events. Browsers, React Native and Node's global `WebSocket` all fit it, and so does a test's
 *          fake socket.
 * Boundary: a type only, so the `./client` entry needs no DOM types (ADR 0538 decision 14: no DOM).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 13 and 14).
 */

/** The WebSocket surface the transport reads. */
export interface SocketLike {
  /** 0 connecting, 1 open, 2 closing, 3 closed. */
  readonly readyState: number;

  /** Writes one text frame. */
  readonly send: (data: string) => void;

  /** Closes with a code. */
  readonly close: (code?: number, reason?: string) => void;

  /** Hears `open`, each `message` (its `data`), `close` (its `code`) and `error`. */
  readonly addEventListener: (
    type: "open" | "message" | "close" | "error",
    listener: (event: { readonly data?: unknown; readonly code?: number }) => void,
  ) => void;
}
