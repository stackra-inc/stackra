/**
 * Stackra file contract:
 * Purpose: `TelegramWebhookInfo`, Telegram's answer to `getWebhookInfo`, normalised: the URL set (empty when none),
 *          the updates waiting, and the last delivery error with its time.
 * Boundary: a type only; the driver maps Telegram's snake_case fields and Unix seconds onto these.
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#webhookinfo
 */

/** The webhook as Telegram holds it. */
export interface TelegramWebhookInfo {
  /** The URL set; empty when no webhook is set. */
  readonly url: string;

  /** Updates Telegram holds, not yet delivered. */
  readonly pendingUpdateCount: number;

  /** Telegram's text of the last delivery error, when one happened. */
  readonly lastErrorMessage?: string;

  /** When the last delivery error happened. */
  readonly lastErrorAt?: Date;

  /** The update kinds the webhook receives; absent means Telegram's default set. */
  readonly allowedUpdates?: readonly string[];
}
