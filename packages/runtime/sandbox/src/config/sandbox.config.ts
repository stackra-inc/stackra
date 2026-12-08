/**
 * Stackra file contract:
 * Purpose: `SandboxConfig`, the sandbox's configuration (key `sandbox`): which drivers run the tenant container
 *          sandboxes and the egress gateway, the providers' settings and the gateway's floor and limits.
 * Boundary: a configuration class over `SandboxOptions` with no env map; runway's `config.sandbox` layer sets it per
 *           environment, and the Daytona key is the `SANDBOX_DAYTONA_API_KEY` secret. A host overrides it as
 *           `class SandboxConfig extends BaseSandboxConfig` with `override` members only.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 20); ADR 0146 as amended; ADR 0543 (decision 3: which provider is
 *                     configuration, never code).
 */
import { Config } from "@stackra/config";

import { SandboxOptions } from "#core/schemas/sandbox-options.schema";

/**
 * The sandbox's configuration, injected by type and validated once at boot.
 *
 * @example
 * // runway.yaml
 * config: { sandbox: { host: daytona, daytona: { egressCidr: 203.0.113.10/32 } } }
 */
export class SandboxConfig extends Config({ schema: SandboxOptions }) {}
