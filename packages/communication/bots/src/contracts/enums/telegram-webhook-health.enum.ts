/**
 * Stackra file contract:
 * Purpose: `TelegramWebhookHealth`, what the ops console shows for the bot's webhook: registered at our URL and
 *          healthy, not registered, registered at another URL, or registered with Telegram reporting delivery errors.
 * Boundary: an `Enum.of` value plus the type of the same name; `telegramWebhookHealth` derives it from Telegram's
 *           `getWebhookInfo` answer and the URL this host expects. Labels are the derived i18n keys
 *           `bots::enums.telegram_webhook_health.<code>`.
 * Runtime: isomorphic
 * Governing contract: STA-3700 (webhook registration and status from the ops console);
 *                     https://core.telegram.org/bots/api#getwebhookinfo
 */
import { Enum } from "@stackra/contracts";

/**
 * The webhook states.
 *
 * @example
 * if (status.health !== TelegramWebhookHealth.Registered) showRegisterButton();
 */
export const TelegramWebhookHealth = Enum.of({
  /** Registered at the expected URL with no recent delivery error. */
  Registered: "registered",
  /** No webhook is set: Telegram holds the updates (or the bot polls). */
  Missing: "missing",
  /** A webhook is set, but at another URL (another environment, or an old host). */
  WrongUrl: "wrong_url",
  /** Registered at the expected URL, but Telegram reports a recent delivery error. */
  Failing: "failing",
});

/** One of the codes above. */
export type TelegramWebhookHealth = Enum.Value<typeof TelegramWebhookHealth>;
