/**
 * Stackra file contract:
 * Purpose: `TelegramWebhookPermissions`, the permissions of the Telegram bot's webhook in the ops console:
 *          `bots.telegram_webhook.<verb>`.
 * Boundary: statics only. Both are system permissions, held by platform staff only, so no tenant role may grant them:
 *           the webhook is one per deployment, not per tenant.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16 and 20); ADR 0132 as amended; ADR 0099 (risk); STA-3700 (registration
 *                     from the ops console).
 */
import { Permission, Permissions } from "@stackra/iam";

/**
 * Referenced by the webhook action and query.
 *
 * @example
 * export class RegisterTelegramWebhookAction extends Action({ permission: TelegramWebhookPermissions.register, ... }) {}
 */
export class TelegramWebhookPermissions extends Permissions {
  /** See the webhook's status. */
  static readonly read = Permission.L0.system();

  /** Register the webhook and the command menus; L2, so a person confirms it first. */
  static readonly register = Permission.L2.system();
}
