/**
 * Stackra file contract:
 * Purpose: `isDataRoleOf(database, role)`, whether `role` is one of the roles Runway names for the live database
 *          `database` (ADR 0544 decision 9): its owner `<db>_owner`, a group `<db>_<kind>`, or a login alternate
 *          `<db>_<kind>_a` / `<db>_<kind>_b`, for the kinds of `DataRoleKind`.
 * Boundary: pure. A bare name prefix is not enough: the default template `{database}_{environment}` lets one live
 *           name start another (`pay_production` and `pay_production_eu`), so `pay_production_eu_app_a` starts with
 *           `pay_production_`. Matching the exact role shapes keeps describe, revokes, archive and drop of one
 *           database away from the roles of another.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 8 and 9; proposed, STA-3616).
 */
import { Enum } from "@stackra/contracts";

import { DataRoleKind } from "#core/enums/data-role-kind.enum";

/** What follows `<db>_` in a login kind's group or alternate: the kind (never the owner), then `_a` or `_b`. */
const LOGIN_ROLE = new RegExp(
  `^(${Enum.values(DataRoleKind)
    .filter((kind) => kind !== DataRoleKind.Owner)
    .join("|")})(_[ab])?$`,
);

/**
 * True when `role` is the owner, a group or a login alternate of `database`.
 *
 * @param database - the live database name (`pay_production`); a lower-case identifier (`dataDatabaseName`).
 * @param role - a role name as Postgres reports it.
 * @example
 * isDataRoleOf("pay_production", "pay_production_app_a"); // true
 * isDataRoleOf("pay_production", "pay_production_eu_app_a"); // false: another database's role
 */
export function isDataRoleOf(database: string, role: string): boolean {
  if (!role.startsWith(`${database}_`)) return false;
  const rest = role.slice(database.length + 1);
  return rest === DataRoleKind.Owner || LOGIN_ROLE.test(rest);
}
