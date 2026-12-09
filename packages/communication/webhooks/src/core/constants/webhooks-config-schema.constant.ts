/**
 * Stackra file contract:
 * Purpose: `WEBHOOKS_CONFIG_SCHEMA`, the zod schema this package ships for `WebhooksConfig` (exported as
 *          `WebhooksConfig$`): `deliveryTimeout` (15 seconds) and `objectTimeout` (10 seconds), each a `Duration`
 *          above zero and at most five minutes.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults; they equal `WebhooksOptions`' initializers (tested). The bound is `isOutboundTimeout`'s,
 *           so a wrong value fails at boot, never at the first delivery.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0260 (amendment 2026-12-09,
 *                     STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { isOutboundTimeout } from "@stackra/transport";
import { z } from "zod";

// shortcut: authored until gen compiles this package's WebhooksOptions into #stackra/schemas; replace with STA-339.
/** The shipped `WebhooksConfig$`. */
export const WEBHOOKS_CONFIG_SCHEMA = z.object({
  deliveryTimeout: z
    .custom<Duration>(isOutboundTimeout, {
      message: "deliveryTimeout is a Duration above zero, at most 5 minutes",
    })
    .default(Duration.seconds(15)),
  objectTimeout: z
    .custom<Duration>(isOutboundTimeout, {
      message: "objectTimeout is a Duration above zero, at most 5 minutes",
    })
    .default(Duration.seconds(10)),
});
