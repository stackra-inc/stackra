/**
 * Stackra file contract:
 * Purpose: `CAPTCHA_CONFIG_SCHEMA`, the shipped `CaptchaConfig$`: how long a captcha verifier's call to its provider
 *          (Turnstile's siteverify) may wait for the answer.
 * Boundary: data shape only; the defaults equal `CaptchaOptions`' initializers (tested). `verifyTimeout` is a
 *           `Duration` above zero and at most five minutes (`isOutboundTimeout`), 5 seconds by default: the
 *           verification is on the sign-in and sign-up path (`OUTBOUND_DEFAULTS.authTimeout`).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0260 (amendment 2026-12-09, decision
 *                     O2, STA-3923).
 */
import type { Duration } from "@stackra/contracts";
import { isOutboundTimeout, OUTBOUND_DEFAULTS } from "@stackra/transport";
import { z } from "zod";

// shortcut: authored until gen compiles this package's CaptchaOptions into #stackra/schemas; replace with STA-339.
/** The shipped `CaptchaConfig$`. */
export const CAPTCHA_CONFIG_SCHEMA = z.object({
  // A wrong value fails at boot, never at the first sign-in (ADR 0260 O2).
  verifyTimeout: z
    .custom<Duration>(isOutboundTimeout, {
      message: "verifyTimeout is a Duration above zero and at most 5 minutes",
    })
    .default(OUTBOUND_DEFAULTS.authTimeout),
});
