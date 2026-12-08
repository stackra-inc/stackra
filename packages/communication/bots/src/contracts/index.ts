/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./contracts` entry of @stackra/bots: the `TelegramBotApi`, `TelegramLinks` and
 *          `TelegramUpdateClaims` ports, the `TelegramWebhookHealth` words, and the Telegram types (updates, messages,
 *          buttons, links, codes, the webhook), until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. The leaf: it imports no other entry of this package.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; STA-3700.
 */
export { TelegramWebhookHealth } from "#contracts/enums/telegram-webhook-health.enum";
export { TelegramBotApi } from "#contracts/ports/telegram-bot-api.port";
export { TelegramLinks } from "#contracts/ports/telegram-links.port";
export { TelegramUpdateClaims } from "#contracts/ports/telegram-update-claims.port";
export type { TelegramBotCommand } from "#contracts/types/telegram-bot-command.type";
export type { TelegramButton } from "#contracts/types/telegram-button.type";
export type { TelegramCallbackQuery } from "#contracts/types/telegram-callback-query.type";
export type { TelegramLinkCode } from "#contracts/types/telegram-link-code.type";
export type { TelegramLink } from "#contracts/types/telegram-link.type";
export type { TelegramMessage } from "#contracts/types/telegram-message.type";
export type { TelegramOutboundMessage } from "#contracts/types/telegram-outbound-message.type";
export type { TelegramSender } from "#contracts/types/telegram-sender.type";
export type { TelegramUpdate } from "#contracts/types/telegram-update.type";
export type { TelegramWebhookInfo } from "#contracts/types/telegram-webhook-info.type";
export type { TelegramWebhookRegistration } from "#contracts/types/telegram-webhook-registration.type";
