/**
 * Stackra file contract:
 * Purpose: `dataSecretNames(resource, role)`, the vault names one role's credentials are written under:
 *          `<RESOURCE>_<ROLE>_USER`, `_PASSWORD` and `_URL`, plus the aliases a service reads, `DATABASE_URL` for the
 *          `app` role's pooled URL and `DATABASE_DIRECT_URL` for the migrator's direct URL.
 * Boundary: pure; names only. A `-` in the resource key becomes `_`.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 7; proposed, STA-3616); ADR 0542 (`DATABASE_DIRECT_URL`); ADR 0173.
 */
import { DIRECT_DATABASE_URL_VARIABLE } from "#core/constants/direct-database-url-variable.constant";
import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import type { DataSecretNames } from "#core/types/data-secret-names.type";

/**
 * The secret names of `role` in `resource`.
 *
 * @example
 * dataSecretNames("main-db", "app");
 * // { user: "MAIN_DB_APP_USER", password: "MAIN_DB_APP_PASSWORD", url: "MAIN_DB_APP_URL", aliases: ["DATABASE_URL"] }
 */
export function dataSecretNames(resource: string, role: DataRoleKind): DataSecretNames {
  const prefix = `${resource}_${role}`.replaceAll("-", "_").toUpperCase();
  const aliases =
    role === DataRoleKind.App
      ? ["DATABASE_URL"]
      : role === DataRoleKind.Migrator
        ? [DIRECT_DATABASE_URL_VARIABLE]
        : [];
  return {
    user: `${prefix}_USER`,
    password: `${prefix}_PASSWORD`,
    url: `${prefix}_URL`,
    aliases,
  };
}
