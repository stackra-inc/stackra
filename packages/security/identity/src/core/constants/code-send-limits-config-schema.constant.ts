/**
 * Stackra file contract:
 * Purpose: `CODE_SEND_LIMITS_CONFIG_SCHEMA`, the zod schema this package ships for `CodeSendLimitsConfig` (exported as
 *          `CodeSendLimitsConfig$`): the per-address, per-day, per-network and global brake numbers of emailed
 *          sign-in code sends, and the one `Retry-After` of every refusal.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults, which equal `CodeSendLimitsOptions`' initializers (tested). Every number is a whole number
 *           from 1, so a limit can be tightened or loosened but never switched off by a zero.
 * Runtime: isomorphic
 * Governing contract: STA-3683; ADR 0294 (decision 26: a package ships its own `X$`).
 */
import { z } from "zod";

/** A whole number from 1 up to `max`. */
function count(max: number, fallback: number) {
  return z.number().int().min(1).max(max).default(fallback);
}

// shortcut: authored until gen compiles this package's CodeSendLimitsOptions into #stackra/schemas (STA-339).
/** The shipped `CodeSendLimitsConfig$`. */
export const CODE_SEND_LIMITS_CONFIG_SCHEMA = z.object({
  windowSeconds: count(86_400, 600),
  dayWindowSeconds: count(604_800, 86_400),
  perAddressPerDay: count(1000, 10),
  webPerAddress: count(1000, 3),
  webPerNetwork: count(100_000, 20),
  nativePerAddress: count(1000, 2),
  nativePerNetwork: count(100_000, 10),
  nativeUnattestedPerAddress: count(1000, 1),
  nativeUnattestedPerNetwork: count(100_000, 5),
  globalPerMinute: count(1_000_000, 120),
  retryAfterSeconds: count(86_400, 600),
});
