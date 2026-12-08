/**
 * Stackra file contract:
 * Purpose: `TelegramLinkCode`, a stored one-time link code: its SHA-256 (never the code), the Telegram user and chat
 *          that asked for it, the chat's language, when it expires and when it was used.
 * Boundary: a type only. The code itself leaves only in the bot's button to the same chat; the store keeps the hash,
 *           so a leaked table links nobody. `usedAt` is set by the store in the same step that reads it, so two
 *           confirmations of one single-use code cannot both pass.
 * Runtime: isomorphic
 * Governing contract: STA-3700 (one-time code: single use, 10 minutes by default).
 */

/** A stored link code. */
export interface TelegramLinkCode {
  /** The base64url SHA-256 of the code. */
  readonly codeHash: string;

  /** Telegram's id of the user who sent `/start`. */
  readonly telegramUserId: string;

  /** Telegram's id of the private chat. */
  readonly chatId: string;

  /** The chat's language. */
  readonly language: string;

  /** When it was made. */
  readonly createdAt: Date;

  /** After this instant the code is refused. */
  readonly expiresAt: Date;

  /** When it was first used; absent until then. */
  readonly usedAt?: Date;
}
