/**
 * Stackra file contract:
 * Purpose: `IdentityStoresConfig`, the configuration of the identity stores (key `identity.identity_stores`): the
 *          driver of `ApiKeyStore`, of `ServicePrincipals` and of `AutomationPrincipals`, and the running environment,
 *          which refuses a `memory` store outside `dev` and `test` at boot.
 * Boundary: a configuration class over `IdentityStoresOptions`; its env map is `STACKRA_ENVIRONMENT` only, which makes
 *           `environment` runtime-only: `buildConfig` checks the variable against the one closed list and refuses a
 *           value for the field (STA-2844). Runway's `config.identity.identity_stores` layer sets the drivers per
 *           environment (gen's `#stackra/runway-config`, applied by `bootApp`). No secret: the stores use the app's own
 *           database connection, and every key rests as its SHA-256 only.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1, 5 and 7.4); ADR 0294 (decisions 19 and 20); ADR 0146 as amended; ADR
 *                     0266 (decision 2); ADR 0296 (amendment 2026-11-26); STA-2844.
 */
import { Config } from "@stackra/config";

import { IdentityStoresOptions } from "#core/schemas/identity-stores-options.schema";

/**
 * The identity stores' configuration.
 *
 * @example
 * const config = buildConfig(IdentityStoresConfig, {
 *   values: { apiKeys: "postgres", servicePrincipals: "postgres", automationPrincipals: "postgres" },
 * });
 */
export class IdentityStoresConfig extends Config({
  schema: IdentityStoresOptions,
  env: { environment: "STACKRA_ENVIRONMENT" },
}) {}
