/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./testing` entry of @stackra/realtime (`fakeRealtime` and the `RealtimeFake` it
 *          returns, and the shared `RealtimeDriver` conformance suite with its permission and subject types) until
 *          `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Imports `.` only; no other package's `./testing` (ADR 0269
 *           decision 3). `RealtimeFake` is a type here: tests build one through `fakeRealtime`.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 15); ADR 0269 (decision 3); the STA-347 stand-in barrel decision; ADR 0542.
 */
export { REALTIME_CONFORMANCE_PERMISSION } from "#testing/constants/realtime-conformance-permission.constant";
export { fakeRealtime } from "#testing/functions/fake-realtime.function";
export type { RealtimeFake } from "#testing/realtime.fake";
export { runRealtimeDriverConformance } from "#testing/functions/run-realtime-driver-conformance.function";
export type { RealtimeConformanceResult } from "#testing/types/realtime-conformance-result.type";
export type { RealtimeConformanceSubject } from "#testing/types/realtime-conformance-subject.type";
export type { RealtimeConformanceSubscriber } from "#testing/types/realtime-conformance-subscriber.type";
