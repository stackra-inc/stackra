/**
 * Stackra file contract:
 * Purpose: `RequirementCasePermissions`, the permission of the staff queue of members stuck on a requirement:
 *          `requirements.requirement_case.read`.
 * Boundary: statics only. The queue's rows are platform rows (no tenant), so row-level security shows them only to a
 *           platform call: a member who somehow holds this permission reads zero rows in its own scope.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16 and 20); ADR 0239; STA-3735 ("Figentra staff see a queue").
 */
import { Permission, Permissions } from "@stackra/iam";

/**
 * Granted to the platform's support staff role.
 *
 * @example
 * export class ListStuckRequirementsQuery extends Query({ key: "requirement.stuck", permission: RequirementCasePermissions.read, ... }) {}
 */
export class RequirementCasePermissions extends Permissions {
  /** Read the staff queue. */
  static readonly read = Permission.L1;
}
