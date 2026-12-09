/**
 * Stackra file contract:
 * Purpose: `InfraObservabilityConfig$`, the shipped schema of `InfraObservabilityOptions`: the health driver's target, defaulted.
 * Boundary: authored until gen compiles `InfraObservabilityOptions` into `#stackra/schemas` (STA-339); mirrors the shape field for
 *           field, so `.parse({})` gives the defaults and a member's override schema can `.extend` it.
 * Runtime: isomorphic
 * Governing contract: ADR 0402 (decision 5); ADR 0294 (decision 26).
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: the health probe's `healthTimeout` is configuration).
 */
import { Duration } from "@stackra/contracts";
import { isOutboundTimeout, OUTBOUND_DEFAULTS } from "@stackra/transport";
import { z } from "zod";

// shortcut: authored until gen compiles this package's InfraObservabilityOptions into #stackra/schemas; replace with STA-339.
/** The shipped `InfraObservabilityConfig$`. */
export const InfraObservabilityConfig$ = z.object({
  url: z
    .string()
    .regex(/^(|https:\/\/[^\s/]+(\/\S*)?)$/, "Expected empty or an https:// URL")
    .default(""),
  // The health probe's time: 5 s, above zero and at most OUTBOUND_DEFAULTS.maxTimeout.
  healthTimeout: z
    .custom<Duration>(isOutboundTimeout, {
      message: `Expected a duration above zero and at most ${OUTBOUND_DEFAULTS.maxTimeout}`,
    })
    .default(Duration.seconds(5)),
  // One Better Stack Uptime API call: 10 s (OUTBOUND_DEFAULTS.timeout), at most OUTBOUND_DEFAULTS.maxTimeout.
  uptimeTimeout: z
    .custom<Duration>(isOutboundTimeout, {
      message: `Expected a duration above zero and at most ${OUTBOUND_DEFAULTS.maxTimeout}`,
    })
    .default(OUTBOUND_DEFAULTS.timeout),
});
