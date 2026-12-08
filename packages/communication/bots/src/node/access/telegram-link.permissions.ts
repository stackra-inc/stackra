/**
 * Stackra file contract:
 * Purpose: `TelegramLinkPermissions`, the permissions of a member's Telegram link: `bots.telegram_link.<verb>`, each
 *          with its risk.
 * Boundary: statics only; the value is the risk and nothing else. Keys are derived from the module, the class (minus
 *           `Permissions`) and the static; labels are the derived i18n keys `bots::permissions.telegram_link.<verb>`.
 *           A member links and unlinks only their own account (the actions use the caller's id), so no policy is
 *           needed.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16 and 20); ADR 0132 as amended; ADR 0208 (names); ADR 0099 (risk);
 *                     STA-3700.
 */
import { Permission, Permissions } from "@stackra/iam";

/**
 * Referenced by the link actions.
 *
 * @example
 * export class ConfirmTelegramLinkAction extends Action({ key: "telegram_link.confirm", permission: TelegramLinkPermissions.confirm, ... }) {}
 */
export class TelegramLinkPermissions extends Permissions {
  /** Link a Telegram account to oneself; L2, so the panel asks the member to confirm. */
  static readonly confirm = Permission.L2;

  /** Unlink one's own Telegram account; L2, so the panel asks the member to confirm. */
  static readonly unlink = Permission.L2;
}
