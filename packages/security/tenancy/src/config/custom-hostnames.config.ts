/**
 * Stackra file contract:
 * Purpose: `CustomHostnamesConfig`, the configuration of a scope's custom hostnames (key `tenancy.custom_hostnames`):
 *          the `CustomHostnames` driver, the Cloudflare for SaaS zone, the API token, the API base, the minimum TLS
 *          version and the call timeout (STA-3549).
 * Boundary: a configuration class over `CustomHostnamesOptions` with no env map; runway's layer sets it per environment
 *           (production: `cloudflare` with the SaaS zone), and the `TENANCY_CLOUDFLARE_API_TOKEN` secret comes from the
 *           secret store. The defaults (`memory`) keep a boot with no configuration working.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 20); ADR 0146 as amended; ADR 0276; STA-3549.
 */
import { Config } from "@stackra/config";

import { CustomHostnamesOptions } from "#core/schemas/custom-hostnames-options.schema";

/**
 * The custom-hostname configuration.
 *
 * @example
 * const config = buildConfig(CustomHostnamesConfig, { values: { driver: "cloudflare", zoneId }, secrets });
 */
export class CustomHostnamesConfig extends Config({ schema: CustomHostnamesOptions }) {}
