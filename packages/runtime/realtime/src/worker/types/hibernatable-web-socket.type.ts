/**
 * Stackra file contract:
 * Purpose: `HibernatableWebSocket`, the server side of a Workers WebSocket as @stackra/realtime uses it: send a text
 *          frame, close with an application code, accept it outside hibernation, and keep a small attachment that
 *          survives the Durable Object's hibernation.
 * Boundary: a structural subset of the Workers `WebSocket`, so no Cloudflare type package is needed (ADR 0542
 *           decision 5). An attachment is structured-clone data of at most 2,048 bytes; the room object keeps large
 *           data (a session's permissions) in storage instead.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */

/** An accepted server WebSocket. */
export interface HibernatableWebSocket {
  /** Sends one text frame. */
  send: (message: string) => void;

  /** Closes with an application close code (1000, or 3000 to 4999) and a reason. */
  close: (code?: number, reason?: string) => void;

  /** Accepts the socket without hibernation (used for a socket that is refused at once). */
  accept?: () => void;

  /** Stores `value` with the socket, kept across hibernation. */
  serializeAttachment: (value: unknown) => void;

  /** The value last stored with `serializeAttachment`, or `null`. */
  deserializeAttachment: () => unknown;

  /** `WebSocket.readyState`: 1 open, 2 closing, 3 closed. */
  readonly readyState?: number;
}
