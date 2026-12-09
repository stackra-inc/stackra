/**
 * Stackra file contract:
 * Purpose: `InfraCloudflareConfig$`, the shipped schema of `InfraCloudflareOptions`: the health driver's target, defaulted.
 * Boundary: authored until gen compiles `InfraCloudflareOptions` into `#stackra/schemas` (STA-339); mirrors the shape field for
 *           field, so `.parse({})` gives the defaults and a member's override schema can `.extend` it.
 * Runtime: isomorphic
 * Governing contract: ADR 0402 (decision 5); ADR 0294 (decision 26).
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: the health probe's `healthTimeout` is configuration).
 */
import { Duration } from "@stackra/contracts";
import { isOutboundTimeout, OUTBOUND_DEFAULTS } from "@stackra/transport";
import { z } from "zod";

// shortcut: authored until gen compiles this package's InfraCloudflareOptions into #stackra/schemas; replace with STA-339.
/** The shipped `InfraCloudflareConfig$`. */
export const InfraCloudflareConfig$ = z.object({
  host: z
    .string()
    .regex(
      /^(|(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63})$/,
      "Expected empty or a host name without a scheme",
    )
    .default(""),
  // The health probe's time: 5 s, above zero and at most OUTBOUND_DEFAULTS.maxTimeout.
  healthTimeout: z
    .custom<Duration>(isOutboundTimeout, {
      message: `Expected a duration above zero and at most ${OUTBOUND_DEFAULTS.maxTimeout}`,
    })
    .default(Duration.seconds(5)),
});
