/**
 * Stackra file contract:
 * Purpose: `RequirementStatePermissions`, the permissions of a scope's requirement progress:
 *          `requirements.requirement_state.<verb>`, each with its risk.
 * Boundary: statics only; the value is the risk. Labels are the derived i18n keys
 *           `requirements::permissions.requirement_state.<verb>`. The reminder job's permission is system-held.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16 and 20); ADR 0132 as amended; ADR 0099 (risk).
 */
import { Permission, Permissions } from "@stackra/iam";

/**
 * Every Requirements Center action and query names one of these.
 *
 * @example
 * export class StartRequirementAction extends Action({ key: "requirement.start", permission: RequirementStatePermissions.work, ... }) {}
 */
export class RequirementStatePermissions extends Permissions {
  /** Read the scope's checklists and a requirement's history. */
  static readonly read = Permission.L0;

  /** Start a requirement, mark it waiting on the store, run its check or ask support about it (a write, so L2). */
  static readonly work = Permission.L2;

  /** Record an attested answer or mark a requirement done: what the publishing gate trusts, so a person confirms. */
  static readonly attest = Permission.L2;

  /** Send the Notify reminders and refresh the staff queue; held only by the platform's scheduler. */
  static readonly remind = Permission.L2.system();
}
