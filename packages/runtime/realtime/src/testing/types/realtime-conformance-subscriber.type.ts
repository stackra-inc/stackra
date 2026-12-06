/**
 * Stackra file contract:
 * Purpose: `RealtimeConformanceSubscriber`, one test subscriber a `RealtimeConformanceSubject` connected: what it
 *          received so far and how to close it.
 * Boundary: a type only. `received` answers messages as the driver delivers them (a message object, or the decoded
 *           JSON of a socket frame).
 * Runtime: isomorphic
 * Governing contract: ADR 0142; ADR 0542 (conformance plan).
 */

/** One connected test subscriber. */
export interface RealtimeConformanceSubscriber {
  /** Every message it received so far, decoded. */
  readonly received: () => readonly unknown[];

  /** Closes it, as a client going away. */
  readonly close: () => void;
}
