/**
 * Stackra file contract:
 * Purpose: `TransportStatus`, where an assistant transport stands: connecting for the first time, open, reconnecting
 *          after a drop, offline (the device said so), or closed (by the caller, or by a refusal it must not retry).
 * Boundary: an enum (`Enum.of`), snake_case codes (ADR 0231). Only `open` writes; every other status refuses a write
 *           instead of queueing it (ADR 0538 Enforcement of 1.7: no write queued while offline).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 12 and 13).
 */
import { Enum } from "@stackra/contracts";

/**
 * A transport's status.
 *
 * @example
 * if (transport.status === TransportStatus.Open) transport.send({ type: "stop" });
 */
export const TransportStatus = Enum.of({
  /** The first connection is being made. */
  Connecting: "connecting",
  /** Connected: messages flow both ways. */
  Open: "open",
  /** Dropped; waiting out the backoff before the next attempt, which resumes after the last `seq`. */
  Reconnecting: "reconnecting",
  /** The device reported no network; reconnects as soon as it is back. */
  Offline: "offline",
  /** Closed for good: by `close()`, or by a refusal close code (4400 to 4499, or 1008). */
  Closed: "closed",
});

/** One of the codes above. */
export type TransportStatus = Enum.Value<typeof TransportStatus>;
