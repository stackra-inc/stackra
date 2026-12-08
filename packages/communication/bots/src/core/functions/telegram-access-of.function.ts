/**
 * Stackra file contract:
 * Purpose: `telegramAccessOf`, the resolved `BotsSettings` as the `TelegramAccess` the Telegram services take: the
 *          allow-list text split into entries.
 * Boundary: a pure function. Entries are separated by commas, spaces or line breaks; blank ones are dropped.
 * Runtime: isomorphic
 * Governing contract: STA-3700.
 */
import type { BotsSettings } from "#core/bots.settings";
import type { TelegramAccess } from "#core/types/telegram-access.type";

/**
 * The access rules of `settings`.
 *
 * @example
 * const access = telegramAccessOf(await this.settings.get(BotsSettings));
 */
export function telegramAccessOf(
  settings: Pick<
    BotsSettings,
    | "telegramAllowListOn"
    | "telegramAllowList"
    | "telegramLinkCodeMinutes"
    | "telegramLinkCodeSingleUse"
  >,
): TelegramAccess {
  return {
    allowListOn: settings.telegramAllowListOn,
    allowList: settings.telegramAllowList.split(/[\s,]+/u).filter((entry) => entry !== ""),
    linkCodeMinutes: settings.telegramLinkCodeMinutes,
    linkCodeSingleUse: settings.telegramLinkCodeSingleUse,
  };
}
