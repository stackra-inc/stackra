/**
 * Stackra file contract:
 * Purpose: `TelegramSender`, the sender of a Telegram message or callback: their id, whether they are a bot, and the
 *          language their Telegram app reports.
 * Boundary: a type only. The id is a string, so Telegram's integer ids (up to 52 bits) stay exact everywhere.
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#user
 */

/** The sender of a message or a callback. */
export interface TelegramSender {
  /** Telegram's id of the user. */
  readonly id: string;

  /** Whether the sender is a bot. */
  readonly isBot: boolean;

  /** The user's language as their Telegram app reports it (`en`, `ar-EG`). */
  readonly languageCode?: string;
}
