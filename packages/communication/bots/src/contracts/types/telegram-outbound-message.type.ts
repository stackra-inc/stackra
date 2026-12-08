/**
 * Stackra file contract:
 * Purpose: `TelegramOutboundMessage`, one message the bot sends to a chat: the chat id, the text and the rows of
 *          buttons under it.
 * Boundary: a type only. The text is plain (no parse mode), so user content can never inject markup; it is already
 *           in the chat's language. Each inner array is one row of buttons.
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#sendmessage
 */
import type { TelegramButton } from "#contracts/types/telegram-button.type";

/** A message to send. */
export interface TelegramOutboundMessage {
  /** Telegram's id of the chat (a private chat's id is the user's id). */
  readonly chatId: string;

  /** The plain text, already in the chat's language. */
  readonly text: string;

  /** Rows of buttons under the text; absent or empty sends the text alone. */
  readonly buttons?: readonly (readonly TelegramButton[])[];
}
