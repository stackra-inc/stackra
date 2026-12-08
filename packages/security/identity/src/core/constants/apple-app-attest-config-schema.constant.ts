/**
 * Stackra file contract:
 * Purpose: `APPLE_APP_ATTEST_CONFIG_SCHEMA`, the zod schema this package ships for `AppleAppAttestConfig` (exported as
 *          `AppleAppAttestConfig$`): the App ID (a 10-character team id, a dot and a bundle id, or empty) and whether
 *          development keys pass.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults, which equal `AppleAppAttestOptions`' initializers (tested): no App ID, production keys only.
 * Runtime: isomorphic
 * Governing contract: STA-3682; ADR 0294 (decision 26).
 */
import { z } from "zod";

// shortcut: authored until gen compiles this package's AppleAppAttestOptions into #stackra/schemas (STA-339).
/** The shipped `AppleAppAttestConfig$`. */
export const APPLE_APP_ATTEST_CONFIG_SCHEMA = z.object({
  appId: z
    .string()
    .regex(/^([A-Z0-9]{10}\.[A-Za-z0-9.-]+)?$/)
    .default(""),
  allowDevelopment: z.boolean().default(false),
});
