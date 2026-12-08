/**
 * Stackra file contract:
 * Purpose: `telegramWebhookHealth`, the console's word for the webhook: missing when Telegram has no URL, wrong URL
 *          when it holds another, failing when it holds ours but reports a delivery error within `recentMs`,
 *          otherwise registered.
 * Boundary: a pure function over Telegram's `getWebhookInfo` answer and the URL this host expects.
 * Runtime: isomorphic
 * Governing contract: STA-3700 (the ops console checks the webhook and shows its status).
 */
import { TelegramWebhookHealth } from "#contracts/enums/telegram-webhook-health.enum";
import type { TelegramWebhookInfo } from "#contracts/types/telegram-webhook-info.type";

/**
 * The webhook's health at `now`.
 *
 * @example
 * telegramWebhookHealth(await telegram.getWebhookInfo(), config.telegramWebhookUrl, now, 3_600_000);
 */
export function telegramWebhookHealth(
  info: TelegramWebhookInfo,
  expectedUrl: string,
  now: Date,
  recentMs: number,
): TelegramWebhookHealth {
  if (info.url === "") return TelegramWebhookHealth.Missing;
  if (info.url !== expectedUrl) return TelegramWebhookHealth.WrongUrl;
  const failedRecently =
    info.lastErrorAt !== undefined && now.getTime() - info.lastErrorAt.getTime() <= recentMs;
  return failedRecently ? TelegramWebhookHealth.Failing : TelegramWebhookHealth.Registered;
}
