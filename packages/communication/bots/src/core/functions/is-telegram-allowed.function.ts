/**
 * Stackra file contract:
 * Purpose: `isTelegramAllowed`, whether an account may use the bot under the allow-list switch: always when the
 *          switch is off; when it is on, only when the list holds `*`, the member's user id or the Telegram user id.
 * Boundary: a pure function over the resolved `TelegramAccess` (the dashboard settings). An empty list with the switch
 *           on allows nobody (fails closed). Entries are trimmed; blank ones are ignored.
 * Runtime: isomorphic
 * Governing contract: STA-3700 (the allow-list switch is a dashboard setting).
 */
import type { TelegramAccess } from "#core/types/telegram-access.type";

/**
 * True when the account may use the bot now.
 *
 * @example
 * if (!isTelegramAllowed(access, { userId: link.userId, telegramUserId: link.telegramUserId })) reply(notAllowed);
 */
export function isTelegramAllowed(
  access: TelegramAccess,
  who: { readonly userId?: string; readonly telegramUserId?: string },
): boolean {
  if (!access.allowListOn) return true;
  const entries = new Set(
    access.allowList.map((entry) => entry.trim()).filter((entry) => entry !== ""),
  );
  if (entries.has("*")) return true;
  if (who.userId !== undefined && entries.has(who.userId)) return true;
  return who.telegramUserId !== undefined && entries.has(who.telegramUserId);
}
