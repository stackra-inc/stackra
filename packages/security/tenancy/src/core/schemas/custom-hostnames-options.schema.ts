/**
 * Stackra file contract:
 * Purpose: `CustomHostnamesOptions`, the shape of `CustomHostnamesConfig`: which `CustomHostnames` driver runs
 *          (`memory` or `cloudflare`), the Cloudflare for SaaS zone, the API token, the API base, the minimum TLS
 *          version of a scope's certificate, and how long one call may take (STA-3549).
 * Boundary: a shape class; it registers this package's own schema (`CUSTOM_HOSTNAMES_CONFIG_SCHEMA`) when the module
 *           loads. Deploy-time values: runway's `config.custom_hostnames` layer sets the driver and the zone per
 *           environment, and the token is the `TENANCY_CLOUDFLARE_API_TOKEN` secret (a token scoped to the SaaS zone's
 *           custom hostnames, edit), read from the secret store and never logged. The defaults (`memory`, no zone)
 *           keep a boot with no configuration working. Server only.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 26); ADR 0146 as amended; ADR 0173 (secrets by name); ADR 0276;
 *                     STA-3549.
 */
import "#core/types/custom-hostnames-driver-names.type";

import { Secret, StackraEnvironment } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { Int, registerSchemas, Schema } from "@stackra/validation";

import { CUSTOM_HOSTNAMES_CONFIG_SCHEMA } from "#core/constants/custom-hostnames-config-schema.constant";
import { TlsVersion } from "#core/enums/tls-version.enum";
import type { CustomHostnames } from "#core/ports/custom-hostnames.port";

/**
 * The custom-hostname settings.
 *
 * @example
 * export class CustomHostnamesConfig extends BaseCustomHostnamesConfig {
 *   override driver = "cloudflare" as const;
 *   override zoneId = "023e105f4ecef8ad9ca31a8372d0c353";
 * }
 */
export class CustomHostnamesOptions extends Schema {
  /** The API token, scoped to the zone's custom hostnames; empty until the secret is set. */
  @Secret("TENANCY_CLOUDFLARE_API_TOKEN")
  apiToken = "";

  /** Seconds one call may take before it counts as unavailable. */
  @Int({
    min: 1,
    max: 120,
  })
  timeoutSeconds = 15;

  /** Which `CustomHostnames` driver runs: `memory` (tests and local runs) or `cloudflare` (Cloudflare for SaaS). */
  driver: DriverName<CustomHostnames> = "memory";

  /** The Cloudflare for SaaS zone id the custom hostnames live in; the `cloudflare` driver refuses to start while empty. */
  zoneId = "";

  /** The Cloudflare API base URL, without a trailing slash. */
  apiBaseUrl = "https://api.cloudflare.com/client/v4";

  /** The lowest TLS version a scope's hostname serves. */
  minTlsVersion: TlsVersion = TlsVersion.V1_2;

  /**
   * The running environment, read from `STACKRA_ENVIRONMENT` in the runtime only (never a runway or test value: the
   * values layer refuses it, STA-2844). Only `dev` and `test` may keep `driver` `memory`; a deployed one
   * (`isDeployedEnvironment`: `preview`, `staging`, `production`) fails boot until it names a durable driver
   * (`refuseDevOnly`, ADR 0541 amendment of 2026-12-09).
   */
  environment: StackraEnvironment = StackraEnvironment.Dev;
}

registerSchemas([[CustomHostnamesOptions, CUSTOM_HOSTNAMES_CONFIG_SCHEMA]]);
