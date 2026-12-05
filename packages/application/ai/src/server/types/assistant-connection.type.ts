/**
 * Stackra file contract:
 * Purpose: `AssistantConnection`, what `AssistantServer.accept` returns for one socket: the host feeds it each inbound
 *          frame and tells it when the socket closed.
 * Boundary: a type only. `receive` never throws: a bad frame becomes a `refused` message or a refusal close.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 13).
 */

/** One accepted socket. */
export interface AssistantConnection {
  /** Handles one inbound frame; resolves once it is handled (its reply may still stream). */
  readonly receive: (data: unknown) => Promise<void>;

  /** The socket closed: stop sending to it. Idempotent. */
  readonly closed: () => void;
}
