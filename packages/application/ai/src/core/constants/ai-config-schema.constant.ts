/**
 * Stackra file contract:
 * Purpose: `AI_CONFIG_SCHEMA`, the zod schema this package ships for `AiConfig` (exported as `AiConfig$`): the
 *          `app_services` model driver's base address (http or https, or empty) and its wait for the answer to start
 *          (1 second to 5 minutes).
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults and a host's generated `AiConfig$` extends it. The defaults equal `AiOptions`' initializers
 *           (tested).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0266 (config picks the driver);
 *                     STA-3635 (the app-services model driver).
 */
import { z } from "zod";

// shortcut: authored until gen compiles this package's AiOptions into #stackra/schemas; replace with STA-339.
/** The shipped `AiConfig$`. */
export const AI_CONFIG_SCHEMA = z.object({
  appServicesUrl: z
    .string()
    .regex(/^(https?:\/\/\S+)?$/)
    .default(""),
  appServicesTimeoutMs: z.number().int().min(1000).max(300_000).default(60_000),
});
