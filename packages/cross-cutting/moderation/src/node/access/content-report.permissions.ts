/**
 * Stackra file contract:
 * Purpose: `ContentReportPermissions`, the members' permission to report content: `moderation.content_report.create`.
 * Boundary: statics only; the value is the risk. The label is `moderation::permissions.content_report.create`. A
 *           member reports as themselves (the action uses the caller's id), so no policy is needed.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16 and 20); ADR 0132 as amended; ADR 0099 (risk); STA-3547.
 */
import { Permission, Permissions } from "@stackra/iam";

/**
 * Referenced by `ReportContentAction`.
 *
 * @example
 * export class ReportContentAction extends Action({ permission: ContentReportPermissions.create, ... }) {}
 */
export class ContentReportPermissions extends Permissions {
  /** Report an item; L2, so the panel asks the member to confirm. */
  static readonly create = Permission.L2;
}
