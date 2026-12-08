/**
 * Stackra file contract:
 * Purpose: `TelegramCallbackQuery`, a tap on a callback button: its id (to answer it), who tapped, the button's data
 *          and the message the button was under.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#callbackquery
 */
import type { TelegramMessage } from "#contracts/types/telegram-message.type";
import type { TelegramSender } from "#contracts/types/telegram-sender.type";

/** A tap on a callback button. */
export interface TelegramCallbackQuery {
  /** Telegram's id of the query, to answer it. */
  readonly id: string;

  /** Who tapped the button. */
  readonly from: TelegramSender;

  /** The button's callback data. */
  readonly data?: string;

  /** The message the button was under. */
  readonly message?: TelegramMessage;
}
