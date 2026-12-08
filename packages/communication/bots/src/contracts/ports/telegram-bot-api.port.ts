/**
 * Stackra file contract:
 * Purpose: the `TelegramBotApi` port: the calls the bot module makes to Telegram's Bot API: send a message, answer a
 *          button tap, set, read and delete the webhook, and set the command menu.
 * Boundary: an abstract class that is its own token. The `fetch` driver (`FetchTelegramBotApiDriver`) calls
 *           `https://api.telegram.org/bot<token>/<method>` with the `BOTS_TELEGRAM_BOT_TOKEN` secret; tests bind
 *           `FakeTelegramBotApi` from `./testing`. A driver throws `TelegramApiError` when Telegram answers `ok: false`
 *           and never puts the token in an error, a log line or a URL it returns.
 * Runtime: isomorphic
 * Governing contract: STA-3700; ADR 0266 (the transport is a port); https://core.telegram.org/bots/api
 */
import { Port } from "@stackra/contracts";

import type { TelegramBotCommand } from "#contracts/types/telegram-bot-command.type";
import type { TelegramOutboundMessage } from "#contracts/types/telegram-outbound-message.type";
import type { TelegramWebhookInfo } from "#contracts/types/telegram-webhook-info.type";
import type { TelegramWebhookRegistration } from "#contracts/types/telegram-webhook-registration.type";

/**
 * Talks to Telegram.
 *
 * @example
 * await telegram.sendMessage({ chatId, text, buttons: [[miniAppButton("Open", url)]] });
 */
export abstract class TelegramBotApi extends Port {
  /**
   * Sends `message` to its chat.
   *
   * @returns Telegram's id of the sent message.
   * @throws TelegramApiError when Telegram refuses it.
   */
  abstract sendMessage(message: TelegramOutboundMessage): Promise<number>;

  /** Answers a button tap (stops its spinner), with an optional short notice. */
  abstract answerCallback(callbackQueryId: string, notice?: string): Promise<void>;

  /**
   * Sets the webhook.
   *
   * @throws TelegramApiError when Telegram refuses it (a non-`https` URL, a bad secret token).
   */
  abstract setWebhook(registration: TelegramWebhookRegistration): Promise<void>;

  /** The webhook as Telegram holds it. */
  abstract getWebhookInfo(): Promise<TelegramWebhookInfo>;

  /** Removes the webhook. */
  abstract deleteWebhook(): Promise<void>;

  /** Sets the command menu for `languageCode` (the default menu when absent). */
  abstract setMyCommands(
    commands: readonly TelegramBotCommand[],
    languageCode?: string,
  ): Promise<void>;
}
