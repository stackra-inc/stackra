/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./testing` entry of @stackra/egress (`fakeEgressRuntime`) until `stackra gen` writes
 *          the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing; imports only `.` (ADR 0269 decision 3).
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 5); ADR 0294 (decision 15); ADR 0269 (decision 3).
 */
export { fakeEgressRuntime } from "#testing/fakes/egress-runtime.fake";
