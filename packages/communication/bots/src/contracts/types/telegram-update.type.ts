/**
 * Stackra file contract:
 * Purpose: `TelegramUpdate`, the part of a Telegram update the bot module reads: the update id, and a message or a
 *          callback query.
 * Boundary: a type only; `readTelegramUpdate` checks an inbound body against `TELEGRAM_UPDATE_SCHEMA` and maps it
 *           onto this shape, leaving every other field out.
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#update
 */
import type { TelegramCallbackQuery } from "#contracts/types/telegram-callback-query.type";
import type { TelegramMessage } from "#contracts/types/telegram-message.type";

/** One Telegram update. */
export interface TelegramUpdate {
  /** Telegram's increasing id of the update, for dedupe. */
  readonly updateId: number;

  /** A new message. */
  readonly message?: TelegramMessage;

  /** A button tap. */
  readonly callbackQuery?: TelegramCallbackQuery;
}
