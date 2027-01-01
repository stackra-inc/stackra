/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `.` entry of @stackra/egress (the guard, its policy and runtime types, the floor and
 *          the host matcher) until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. The runtime state and the URL host helper stay internal.
 * Runtime: isomorphic
 * Governing contract: ADR 0546; ADR 0294 (decision 15); the STA-347 stand-in barrel decision.
 */
export { EgressRefusalReason } from "#core/enums/egress-refusal-reason.enum";
export { EgressRefusedError } from "#core/errors/egress-refused.error";
export { assertEgress } from "#core/functions/assert-egress.function";
export { checkEgressUrl } from "#core/functions/check-egress-url.function";
export { dohResolver } from "#core/functions/doh-resolver.function";
export { egressFetch } from "#core/functions/egress-fetch.function";
export { egressRuntime } from "#core/functions/egress-runtime.function";
export { egressTransport } from "#core/functions/egress-transport.function";
export { fetchEgressRuntime } from "#core/functions/fetch-egress-runtime.function";
export { isFloorHost } from "#core/functions/is-floor-host.function";
export { matchesHost } from "#core/functions/matches-host.function";
export { nodeEgressRuntime } from "#core/functions/node-egress-runtime.function";
export { setEgressRuntime } from "#core/functions/set-egress-runtime.function";
export type { EgressAddress } from "#core/types/egress-address.type";
export type { EgressCheck } from "#core/types/egress-check.type";
export type { EgressFetchInit } from "#core/types/egress-fetch-init.type";
export type { EgressPolicy } from "#core/types/egress-policy.type";
export type { EgressRuntime } from "#core/types/egress-runtime.type";
