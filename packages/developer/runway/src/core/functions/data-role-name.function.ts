/**
 * Stackra file contract:
 * Purpose: `dataRoleName`, the live name of one role group of a Figentra Data database (`<db>_<kind>`; its login
 *          alternates add `_a` and `_b`).
 * Boundary: pure; names only.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 6; proposed, STA-3616).
 */
import type { DataRoleKind } from "#core/enums/data-role-kind.enum";

/**
 * A role group's name.
 *
 * @example
 * dataRoleName("pay_production", "app"); // "pay_production_app"
 */
export function dataRoleName(databaseName: string, kind: DataRoleKind): string {
  return `${databaseName}_${kind}`;
}
