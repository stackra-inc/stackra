/**
 * Stackra file contract:
 * Purpose: `ModerationCasePermissions`, the staff permissions of the moderation queue:
 *          `moderation.moderation_case.<verb>`.
 * Boundary: statics only. Which roles hold them (moderators, support) is the host's role data; members hold none, so
 *           the queue and its reporters stay with staff.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16 and 20); ADR 0132 as amended; ADR 0099 (risk); STA-3547.
 */
import { Permission, Permissions } from "@stackra/iam";

/**
 * Referenced by the queue query and the claim and decide actions.
 *
 * @example
 * export class DecideModerationCaseAction extends Action({ permission: ModerationCasePermissions.decide, ... }) {}
 */
export class ModerationCasePermissions extends Permissions {
  /** List the queue and read a case. */
  static readonly read = Permission.L0;

  /** Claim a case to work on it. */
  static readonly claim = Permission.L2;

  /** Decide a case: dismiss, hide, remove or restore the item; L3, it changes what members see. */
  static readonly decide = Permission.L3;
}
