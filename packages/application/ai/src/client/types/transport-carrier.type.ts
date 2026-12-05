/**
 * Stackra file contract:
 * Purpose: `TransportCarrier`, what one way of carrying the envelope (a socket, SSE, the in-memory mock) gives
 *          `exposeTransport`: whether it is closed, how to open the connection, how to write one checked frame, and
 *          how to shut down.
 * Boundary: a type only. The carrier owns its I/O and timers; the shared rules (status, ordering, refusals, no write
 *           unless open) stay in the `TransportCore`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 12 and 13).
 */
import type { AssistantHello } from "#client/types/assistant-hello.type";
import type { AssistantClientMessage } from "#contracts/wire/assistant-client-message.type";

/** One way of carrying the envelope. */
export interface TransportCarrier {
  /** True once the transport was closed for good. */
  readonly isClosed: () => boolean;

  /** Opens (or re-opens) the connection for `hello`. */
  readonly open: (hello: AssistantHello) => void;

  /** Writes one checked frame while open; false when it cannot. */
  readonly write: (
    frame: string,
    message: Exclude<AssistantClientMessage, { type: "hello" }>,
  ) => boolean;

  /** Stops every timer and connection; the transport is closed after it. */
  readonly shut: () => void;
}
