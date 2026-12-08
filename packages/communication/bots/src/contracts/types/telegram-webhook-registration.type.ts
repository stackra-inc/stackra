/**
 * Stackra file contract:
 * Purpose: `TelegramWebhookRegistration`, what `setWebhook` is called with: the URL, the secret token Telegram sends
 *          back in every delivery, the update kinds to receive, and whether to drop the updates queued meanwhile.
 * Boundary: a type only. The secret token is the `BOTS_TELEGRAM_WEBHOOK_SECRET` secret (1 to 256 characters of
 *           `A-Z`, `a-z`, `0-9`, `_` and `-`), never logged.
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#setwebhook
 */

/** A webhook to register. */
export interface TelegramWebhookRegistration {
  /** The `https` URL Telegram posts updates to. */
  readonly url: string;

  /** The secret token Telegram sends in `X-Telegram-Bot-Api-Secret-Token`. */
  readonly secretToken: string;

  /** The update kinds to receive, e.g. `["message", "callback_query"]`. */
  readonly allowedUpdates: readonly string[];

  /** Whether to drop the updates Telegram queued while no webhook was set. */
  readonly dropPendingUpdates: boolean;
}
