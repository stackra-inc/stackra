/**
 * Stackra file contract:
 * Purpose: `CUSTOM_HOSTNAMES_CONFIG_SCHEMA`, the zod schema this package ships for `CustomHostnamesConfig` (exported as
 *          `CustomHostnamesConfig$`): which `CustomHostnames` driver runs, the SaaS zone, the API token, the API base,
 *          the minimum TLS version and the call timeout (STA-3549).
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults; they equal `CustomHostnamesOptions`' initializers (tested). The token is a secret by name
 *           (`TENANCY_CLOUDFLARE_API_TOKEN`), empty by default; the API base is Cloudflare's v4 API.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0276; STA-3549.
 */
import { Enum } from "@stackra/contracts";
import { url } from "@stackra/validation";
import { z } from "zod";

import { CUSTOM_HOSTNAMES_DRIVERS } from "#core/constants/custom-hostnames-drivers.constant";
import { TlsVersion } from "#core/enums/tls-version.enum";

/** The shipped `CustomHostnamesConfig$`. */
export const CUSTOM_HOSTNAMES_CONFIG_SCHEMA = z.object({
  driver: z.enum(CUSTOM_HOSTNAMES_DRIVERS).default("memory"),
  zoneId: z.string().default(""),
  apiToken: z.string().default(""),
  apiBaseUrl: url().default("https://api.cloudflare.com/client/v4"),
  minTlsVersion: z.enum(Enum.values(TlsVersion)).default(TlsVersion.V1_2),
  timeoutSeconds: z.number().int().min(1).max(120).default(15),
});
