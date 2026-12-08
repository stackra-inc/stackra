/**
 * Stackra file contract:
 * Purpose: `TelegramLink`, one member's linked Telegram account: who the member is, which Telegram user and private
 *          chat, the chat's language, and when it was linked.
 * Boundary: a type only. One Telegram account links to one member, and one member has at most one link (a new link
 *           replaces the old). The Telegram ids are personal data: they are never written to an audit entry or a log.
 * Runtime: isomorphic
 * Governing contract: STA-3700 (linking by one-time code).
 */

/** A member's Telegram link. */
export interface TelegramLink {
  /** The member's user id in this app. */
  readonly userId: string;

  /** Telegram's id of the user. */
  readonly telegramUserId: string;

  /** Telegram's id of the private chat the bot talks in. */
  readonly chatId: string;

  /** The chat's language (`en`, `ar`), from Telegram's `language_code` when linked. */
  readonly language: string;

  /** When it was linked. */
  readonly linkedAt: Date;
}
