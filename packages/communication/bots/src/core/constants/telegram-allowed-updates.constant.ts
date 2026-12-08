/**
 * Stackra file contract:
 * Purpose: `TELEGRAM_ALLOWED_UPDATES`, the update kinds the webhook asks Telegram for: messages and button taps.
 * Boundary: a constant only. Every other kind (edited messages, inline queries, chat members) is never delivered, so
 *           the bot never reads data it does not use.
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#update
 */

/** The update kinds the bot receives. */
export const TELEGRAM_ALLOWED_UPDATES: readonly string[] = ["message", "callback_query"];
