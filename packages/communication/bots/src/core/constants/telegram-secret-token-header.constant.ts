/**
 * Stackra file contract:
 * Purpose: `TELEGRAM_SECRET_TOKEN_HEADER`, the header Telegram sends the webhook's secret token in, in lower case as
 *          `TelegramWebhookService#receive` reads headers.
 * Boundary: a constant only.
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#setwebhook
 */

/** `X-Telegram-Bot-Api-Secret-Token`, lower case. */
export const TELEGRAM_SECRET_TOKEN_HEADER = "x-telegram-bot-api-secret-token";
