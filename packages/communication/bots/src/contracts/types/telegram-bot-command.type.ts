/**
 * Stackra file contract:
 * Purpose: `TelegramBotCommand`, one entry of the bot's command menu (`/start`, `/unlink`) with its description in
 *          one language.
 * Boundary: a type only. The command is lower-case, 1 to 32 characters of `a-z`, `0-9` and `_`, without the slash;
 *           the description is 1 to 256 characters (Telegram's limits).
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#botcommand
 */

/** A command menu entry. */
export interface TelegramBotCommand {
  /** The command without its slash, e.g. `unlink`. */
  readonly command: string;

  /** What it does, in the menu's language. */
  readonly description: string;
}
