/**
 * Stackra file contract:
 * Purpose: `TelegramMessage`, the part of a Telegram message the bot module reads: its id, the chat (id and type),
 *          the sender and the text.
 * Boundary: a type only. Media, entities and replies are left out; a message without `text` is not a command.
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#message
 */
import type { TelegramSender } from "#contracts/types/telegram-sender.type";

/** A chat message. */
export interface TelegramMessage {
  /** Telegram's id of the message in its chat. */
  readonly messageId: number;

  /** The chat it was sent in; the bot module acts only in `private` chats. */
  readonly chat: {
    readonly id: string;
    readonly type: "private" | "group" | "supergroup" | "channel";
  };

  /** Who sent it; absent in a channel. */
  readonly from?: TelegramSender;

  /** The text, when it is a text message. */
  readonly text?: string;
}
