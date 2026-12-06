/**
 * Stackra file contract:
 * Purpose: `IamStoresConfig`, the configuration of the IAM stores (key `iam.iam_stores`): the driver of `RoleGrants`,
 *          and the running environment, which refuses a `memory` store outside `dev` and `test` at boot.
 * Boundary: a configuration class over `IamStoresOptions`; its env map is `STACKRA_ENVIRONMENT` only, which makes
 *           `environment` runtime-only: `buildConfig` checks the variable against the one closed list and refuses a
 *           value for the field (STA-2844). Runway's `config.iam.iam_stores` layer sets the drivers per environment
 *           (gen's `#stackra/runway-config`, applied by `bootApp`). No secret: the stores use the app's own database
 *           connection.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1, 5 and 7.3); ADR 0294 (decisions 19 and 20); ADR 0146 as amended; ADR
 *                     0266 (decision 2); ADR 0296 (amendment 2026-11-26); STA-2844.
 */
import { Config } from "@stackra/config";

import { IamStoresOptions } from "#core/schemas/iam-stores-options.schema";

/**
 * The IAM stores' configuration.
 *
 * @example
 * const config = buildConfig(IamStoresConfig, { values: { grants: "postgres" } });
 */
export class IamStoresConfig extends Config({
  schema: IamStoresOptions,
  env: { environment: "STACKRA_ENVIRONMENT" },
}) {}
