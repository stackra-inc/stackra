/**
 * Stackra file contract:
 * Purpose: `SocketTransportOptions`, what `createSocketTransport` takes: the socket URL, the WebSocket constructor
 *          (the global one by default), the host's connectivity port, and timing overrides.
 * Boundary: a type only. The URL carries no secret: the session cookie or the host's own auth authenticates the
 *           socket, and tenant and scope come from that session (plan section 4.3, rule 1).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 13 and 40).
 */
import type { Connectivity } from "#client/types/connectivity.type";
import type { SocketLike } from "#client/types/socket-like.type";

/** How to open the assistant socket. */
export interface SocketTransportOptions {
  /** The `wss:` URL of the assistant socket; put no token in it (a last resort only: proxies log URLs). */
  readonly url: string;

  /** The WebSocket constructor; `globalThis.WebSocket` when absent. */
  readonly WebSocket?: (new (url: string, protocols?: string | string[]) => SocketLike) | undefined;

  /** Subprotocols for the handshake (`Sec-WebSocket-Protocol`), for a server that authenticates by one. */
  readonly protocols?: string | string[] | undefined;

  /**
   * Mints a sign-in ticket from the host's own endpoint, sent in each `hello`, so a token never sits in the URL. The
   * server accepts it once, within 60 seconds, for one person and one thread. A mint that fails or outlasts
   * `ticketTimeout` counts as a failed attempt; a 4401 close mints once more before it is final.
   */
  readonly ticket?: (() => string | Promise<string>) | undefined;

  /** How long a mint may take, in milliseconds (10,000 by default). */
  readonly ticketTimeout?: number | undefined;

  /** The host's online report; without it the transport only learns of a drop from the socket. */
  readonly connectivity?: Connectivity | undefined;

  /** How often to ping, in milliseconds (15,000 by default). */
  readonly heartbeat?: number | undefined;

  /** Silence after which the socket counts as dead, in milliseconds (50,000 by default). */
  readonly silence?: number | undefined;

  /** The last `seq` the caller already applied (a fallback taking over); the first `hello` resumes after it. */
  readonly after?: number | undefined;

  /** The jitter source of the backoff (`Math.random` by default). */
  readonly random?: (() => number) | undefined;
}
