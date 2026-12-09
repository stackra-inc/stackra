/**
 * Stackra file contract:
 * Purpose: `DatabaseConfig`, the database configuration (key `database`): the `/readyz` probe's timeout and whether
 *          a failed probe fails readiness.
 * Boundary: a configuration class over `DatabaseConfigOptions`; runway's `config.database` layer sets it, except
 *           `environment`, which only `STACKRA_ENVIRONMENT` sets (STA-2844), so a deployment's connection verifies TLS.
 *           The connection URL is not here: it is the Encore database's (the boot's). A host overrides it as
 *           `class DatabaseConfig extends BaseDatabaseConfig` with `override` members only.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 4, 19 and 20); ADR 0146 as amended; registry gap R-27; gap analysis
 *                     devx-ops "Health checks" (P0, owner D10).
 */
import { Config } from "@stackra/config";

import { DatabaseConfigOptions } from "#core/schemas/database-config-options.schema";

/**
 * The database configuration.
 *
 * @example
 * import { DatabaseConfig as BaseDatabaseConfig } from "@stackra/database";
 *
 * export class DatabaseConfig extends BaseDatabaseConfig {
 *   override health = { timeout: Duration.seconds(1), critical: true, rowSecurity: true };
 * }
 */
export class DatabaseConfig extends Config({
  schema: DatabaseConfigOptions,
  // the one runtime-only field: whether this is a deployment, which then connects with verified TLS (STA-3977 F8)
  env: { environment: "STACKRA_ENVIRONMENT" },
}) {}
