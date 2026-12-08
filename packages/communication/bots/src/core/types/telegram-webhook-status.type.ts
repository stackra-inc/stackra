/**
 * Stackra file contract:
 * Purpose: `TelegramWebhookStatus`, what the ops console shows for the webhook: its health, the URL Telegram holds and
 *          the one this host expects, the updates waiting, and Telegram's last delivery error.
 * Boundary: a type only; the bot token and the secret token are never in it.
 * Runtime: isomorphic
 * Governing contract: STA-3700 (the ops console checks the webhook and shows its status).
 */
import type { TelegramWebhookHealth } from "#contracts/enums/telegram-webhook-health.enum";

/** The webhook's status. */
export interface TelegramWebhookStatus {
  /** The console's word for it. */
  readonly health: TelegramWebhookHealth;

  /** The URL Telegram holds; empty when none. */
  readonly url: string;

  /** The URL this host expects (`BotsConfig.telegramWebhookUrl`). */
  readonly expectedUrl: string;

  /** Updates Telegram holds, not yet delivered. */
  readonly pendingUpdateCount: number;

  /** Telegram's text of the last delivery error. */
  readonly lastErrorMessage?: string;

  /** When it happened. */
  readonly lastErrorAt?: Date;
}
