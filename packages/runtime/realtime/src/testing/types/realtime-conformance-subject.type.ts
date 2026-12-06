/**
 * Stackra file contract:
 * Purpose: `RealtimeConformanceSubject`, what a driver package hands `runRealtimeDriverConformance` for each case: a
 *          fresh driver, a way to connect a test subscriber to a channel, and, for the `realtime.across-instances`
 *          case, a second driver instance over the same backing store.
 * Boundary: a type only. `connect` subscribes a session that may receive the suite's broadcasts on that channel: it
 *           holds `REALTIME_CONFORMANCE_PERMISSION` and the channel's tenant or principal id (with an allowed realm).
 *           `received` answers what arrived so far, as the driver delivers it (a message object, or the decoded JSON
 *           of a socket frame).
 * Runtime: isomorphic
 * Governing contract: ADR 0142; ADR 0542 (conformance plan).
 */
import type { RealtimeDriver } from "#contracts/index";
import type { RealtimeConformanceSubscriber } from "#testing/types/realtime-conformance-subscriber.type";

/** One case's driver and subscribers. */
export interface RealtimeConformanceSubject {
  /** The driver under test, fresh for the case. */
  readonly driver: RealtimeDriver;

  /** Connects a subscriber to `channel` (`tenant.<id>.<module>` or `principal.<id>.<module>`). */
  readonly connect: (channel: string) => Promise<RealtimeConformanceSubscriber>;

  /** A second driver instance over the same backing store (another isolate, another process). */
  readonly sibling?: () => RealtimeDriver | Promise<RealtimeDriver>;
}
