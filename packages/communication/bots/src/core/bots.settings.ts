/**
 * Stackra file contract:
 * Purpose: `BotsSettings`, the bot settings an admin edits on the dashboard without a deploy: the Telegram
 *          allow-list switch and its entries, and the link code's lifetime and single use.
 * Boundary: this package's one settings group; its key is `bots` and its settings `bots.telegramAllowListOn`,
 *           `bots.telegramAllowList`, `bots.telegramLinkCodeMinutes` and `bots.telegramLinkCodeSingleUse`. A setting
 *           value is a scalar, so the list is one text: entries separated by commas, spaces or line breaks (member
 *           user ids or Telegram user ids; `*` allows everyone). The defaults fail closed: the switch is on and the
 *           list is empty, so nobody uses a new bot until an admin lists them; the code works once for 10 minutes.
 *           Resolved through the settings cascade (the platform's default, then a scope node below). Never a secret.
 *           `telegramAccessOf` turns the resolved group into the `TelegramAccess` the services take. It registers
 *           its schema when the module loads (STA-339 replaces the registration).
 * Runtime: isomorphic
 * Governing contract: STA-3700 (the allow-list switch, and the code's 10 minutes and single use, are settings with
 *                     these defaults); ADR 0307 (rules 22 to 24); ADR 0294 (decisions 16 and 20); ADR 0323.
 */
import { SettingScope, Settings } from "@stackra/settings";
import { Int, registerSchemas, Str } from "@stackra/validation";
import { z } from "zod";

/** The longest allow-list text, which bounds what one read splits. */
const MAX_ALLOW_LIST_LENGTH = 20_000;

/**
 * The bot settings.
 *
 * @example
 * const access = telegramAccessOf(await this.settings.get(BotsSettings));
 */
export class BotsSettings extends Settings({
  scopes: [SettingScope.Platform, SettingScope.Node],
}) {
  /** The accounts allowed while the switch is on: user ids or Telegram user ids, `*` for everyone. */
  @Str({ max: MAX_ALLOW_LIST_LENGTH })
  telegramAllowList = "";

  /** How long a link code stays valid, in minutes. */
  @Int({
    min: 1,
    max: 60,
  })
  telegramLinkCodeMinutes = 10;

  /** Whether only listed accounts may use the Telegram bot; on by default. */
  telegramAllowListOn = true;

  /** Whether a link code is spent the first time it is used. */
  telegramLinkCodeSingleUse = true;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    BotsSettings,
    z.object({
      telegramAllowListOn: z.boolean().default(true),
      telegramAllowList: z.string().max(MAX_ALLOW_LIST_LENGTH).default(""),
      telegramLinkCodeMinutes: z.number().int().min(1).max(60).default(10),
      telegramLinkCodeSingleUse: z.boolean().default(true),
    }),
  ],
]);
