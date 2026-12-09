/**
 * Stackra file contract:
 * Purpose: `IdentityStoresOptions`, the shape of `IdentityStoresConfig`: which driver keeps the API key hashes
 *          (`apiKeys`), the service principals (`servicePrincipals`) and the automation principals
 *          (`automationPrincipals`), and the running environment.
 * Boundary: a shape class; it registers this package's own schema (`IDENTITY_STORES_CONFIG_SCHEMA`) for itself when
 *           the module loads. The defaults are `memory` (ADR 0266 decision 2), allowed only in `dev` and `test`,
 *           except `servicePrincipals`, whose default is the configured callers (`config`, STA-3565): a deployed
 *           environment (`STACKRA_ENVIRONMENT` `preview`, `staging` or `production`, as the one reader
 *           `readEnvironment` of @stackra/config settles it) names `postgres` (or `service` for API keys) in runway, or
 *           boot fails. Each field is typed `DriverName<Port>`, which is how gen ties the field to the port's driver
 *           table (`selectedBy`). `SessionStore` and `Passkeys` are not here: they are a client's flow and a device's
 *           credential manager, and the provider keeps the sessions and the passkeys (ADR 0541 amendment of
 *           2026-12-06).
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1, 4, 5 and 7.4); ADR 0294 (decisions 4, 19 and 26); ADR 0266; ADR 0296
 *                     (amendment 2026-11-26); STA-2844.
 */
import "#core/types/identity-store-driver-names.type";

import { StackraEnvironment } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { registerSchemas, Schema } from "@stackra/validation";

import type { ApiKeyStore } from "#contracts/ports/api-key-store.port";
import type { AutomationPrincipals } from "#contracts/ports/automation-principals.port";
import type { ServicePrincipals } from "#contracts/ports/service-principals.port";
import { IDENTITY_STORES_CONFIG_SCHEMA } from "#core/constants/identity-stores-config-schema.constant";

/**
 * The identity store settings.
 *
 * @example
 * export class IdentityStoresConfig extends BaseIdentityStoresConfig {
 *   override apiKeys: DriverName<ApiKeyStore> = "postgres";
 *   override servicePrincipals: DriverName<ServicePrincipals> = "postgres";
 *   override automationPrincipals: DriverName<AutomationPrincipals> = "postgres";
 * }
 */
export class IdentityStoresOptions extends Schema {
  /**
   * Where the issued API keys' hashes are kept: `memory` (dev and tests), `postgres` (`identity.api_keys`, the
   * service that issues keys) or `service` (a service that reads each key from the identity service by its hash).
   */
  apiKeys: DriverName<ApiKeyStore> = "memory";

  /**
   * Where the service principals come from: `config` (the callers runway renders into `identity.service_principals`,
   * STA-3565, the default), `memory` (dev and tests) or `postgres` (`identity.service_principals`).
   */
  servicePrincipals: DriverName<ServicePrincipals> = "config";

  /**
   * Where the automation principals are kept: `memory` (dev and tests) or `postgres`
   * (`identity.automation_principals`).
   */
  automationPrincipals: DriverName<AutomationPrincipals> = "memory";

  /**
   * The running environment, read from `STACKRA_ENVIRONMENT` in the runtime only (never a runway or test value: the
   * values layer refuses it, STA-2844). Only `dev` and `test` may keep a store in `memory`; a deployed one
   * (`isDeployedEnvironment`: `preview`, `staging`, `production`) fails boot until each names a durable driver.
   */
  environment: StackraEnvironment = StackraEnvironment.Dev;
}

registerSchemas([[IdentityStoresOptions, IDENTITY_STORES_CONFIG_SCHEMA]]);
