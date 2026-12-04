/**
 * Stackra file contract:
 * Purpose: `RunwayConfig`, the configuration of @stackra/runway (key `runway`): what the `encore-cloud`, `eas` and
 *          `mintlify` providers, and infra-aws's engine-cloud link, need beyond the runway, injected by constructor
 *          type.
 * Boundary: a configuration class over `RunwayOptions`. Its env map covers the engine-cloud fields only
 *           (`ENGINE_APP_VARIABLE`, `ENGINE_LINK_VARIABLES`), which makes them runtime-only: they come from the
 *           environment, never from a runway file (whose engine block is removed in 0.34.0). The other fields keep
 *           their defaults or a host override. Loading this module registers the shipped schema, so `buildConfig`
 *           validates the class and every override.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 3); ADR 0294 (decisions 19 and 20); ADR 0146 as amended.
 */
import { Config } from "@stackra/config";
import { registerSchemas } from "@stackra/validation";

import { ENGINE_APP_VARIABLE } from "#core/constants/engine-app-variable.constant";
import { ENGINE_LINK_VARIABLES } from "#core/constants/engine-link-variables.constant";
import { RunwayConfig$ } from "#core/constants/runway-config-schema.constant";
import { RunwayOptions } from "#core/schemas/runway-options.schema";

// shortcut: registered here until gen writes the package's #stackra/schemas registration (registry gap G1, STA-339).
registerSchemas([[RunwayOptions, RunwayConfig$]]);

/**
 * The runway providers' settings.
 *
 * @example
 * const config = buildConfig(RunwayConfig, { env: process.env });
 * const providers = [new EasProviderDriver(config), new MintlifyProviderDriver(config)];
 */
export class RunwayConfig extends Config({
  schema: RunwayOptions,
  env: { encoreApp: ENGINE_APP_VARIABLE, ...ENGINE_LINK_VARIABLES },
}) {}
