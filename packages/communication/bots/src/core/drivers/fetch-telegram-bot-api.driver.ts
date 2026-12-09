/**
 * Stackra file contract:
 * Purpose: `FetchTelegramBotApiDriver`, the `fetch` driver of `TelegramBotApi`: posts JSON to
 *          `<telegramApiOrigin>/bot<token>/<method>` and reads Telegram's `{ ok, result, description }` answer.
 * Boundary: `outboundFetch`, no SDK, so it runs on Node and Workers alike. The token comes from
 *           `BotsConfig.telegramBotToken` (the `BOTS_TELEGRAM_BOT_TOKEN` secret) and appears only in the request URL:
 *           never in an error, a log line or a return value (`outboundFetch` reports the host, never the path). Each
 *           call is abandoned after `telegramTimeoutMs`, and a call is a `POST` without an `Idempotency-Key`, so it
 *           is sent once. Buttons become an `inline_keyboard`; a Mini App button is a `web_app` button.
 * Runtime: isomorphic
 * Governing contract: STA-3700; ADR 0266 (one option, one driver); https://core.telegram.org/bots/api; ADR 0260
 *                     (amendment 2026-12-09, STA-3923: the call is bounded by `telegramTimeoutMs`).
 */
import { Driver } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { outboundFetch } from "@stackra/transport";

import type { BotsConfig } from "#config/bots.config";
import { TelegramBotApi } from "#contracts/ports/telegram-bot-api.port";
import type { TelegramBotCommand } from "#contracts/types/telegram-bot-command.type";
import type { TelegramButton } from "#contracts/types/telegram-button.type";
import type { TelegramOutboundMessage } from "#contracts/types/telegram-outbound-message.type";
import type { TelegramWebhookInfo } from "#contracts/types/telegram-webhook-info.type";
import type { TelegramWebhookRegistration } from "#contracts/types/telegram-webhook-registration.type";
import { TelegramApiError } from "#core/errors/telegram-api.error";

/** Telegram's answer envelope. */
interface Answer {
  readonly ok: boolean;
  readonly result?: unknown;
  readonly description?: string;
}

/** Telegram's `WebhookInfo` fields this driver reads. */
interface RawWebhookInfo {
  readonly url?: string;
  readonly pending_update_count?: number;
  readonly last_error_date?: number;
  readonly last_error_message?: string;
  readonly allowed_updates?: readonly string[];
}

/** One button in Telegram's shape. */
function buttonOf(button: TelegramButton): Record<string, unknown> {
  if (button.miniAppUrl !== undefined)
    return { text: button.text, web_app: { url: button.miniAppUrl } };
  if (button.url !== undefined) return { text: button.text, url: button.url };
  return { text: button.text, callback_data: button.callbackData ?? "" };
}

/**
 * Calls the Bot API over HTTPS.
 *
 * @example
 * const telegram = new FetchTelegramBotApiDriver(buildConfig(BotsConfig));
 * await telegram.sendMessage({ chatId: "42", text: "Hello" });
 */
export class FetchTelegramBotApiDriver extends Driver(TelegramBotApi) {
  /** The bots configuration: origin, token and timeout. */
  private readonly config: BotsConfig;

  /**
   * @param config - the bots configuration: the Bot API origin, the bot token secret and the call timeout.
   */
  constructor(config: BotsConfig) {
    super();
    this.config = config;
  }

  /** Sends a message; returns its id. */
  async sendMessage(message: TelegramOutboundMessage): Promise<number> {
    const rows = message.buttons ?? [];
    const result = await this.call("sendMessage", {
      chat_id: message.chatId,
      text: message.text,
      ...(rows.length === 0
        ? {}
        : { reply_markup: { inline_keyboard: rows.map((row) => row.map(buttonOf)) } }),
    });
    return (result as { readonly message_id?: number } | undefined)?.message_id ?? 0;
  }

  /** Answers a button tap. */
  async answerCallback(callbackQueryId: string, notice?: string): Promise<void> {
    await this.call("answerCallbackQuery", {
      callback_query_id: callbackQueryId,
      ...(notice === undefined ? {} : { text: notice }),
    });
  }

  /** Sets the webhook. */
  async setWebhook(registration: TelegramWebhookRegistration): Promise<void> {
    await this.call("setWebhook", {
      url: registration.url,
      secret_token: registration.secretToken,
      allowed_updates: registration.allowedUpdates,
      drop_pending_updates: registration.dropPendingUpdates,
    });
  }

  /** Reads the webhook. */
  async getWebhookInfo(): Promise<TelegramWebhookInfo> {
    const raw = ((await this.call("getWebhookInfo", {})) ?? {}) as RawWebhookInfo;
    return {
      url: raw.url ?? "",
      pendingUpdateCount: raw.pending_update_count ?? 0,
      ...(raw.last_error_message === undefined ? {} : { lastErrorMessage: raw.last_error_message }),
      ...(raw.last_error_date === undefined
        ? {}
        : { lastErrorAt: new Date(raw.last_error_date * 1000) }),
      ...(raw.allowed_updates === undefined ? {} : { allowedUpdates: raw.allowed_updates }),
    };
  }

  /** Removes the webhook. */
  async deleteWebhook(): Promise<void> {
    await this.call("deleteWebhook", {});
  }

  /** Sets the command menu. */
  async setMyCommands(
    commands: readonly TelegramBotCommand[],
    languageCode?: string,
  ): Promise<void> {
    await this.call("setMyCommands", {
      commands,
      ...(languageCode === undefined ? {} : { language_code: languageCode }),
    });
  }

  /**
   * Posts one method call; returns Telegram's `result`.
   *
   * @throws TelegramApiError when Telegram cannot be reached or answers `ok: false`.
   */
  private async call(method: string, body: Record<string, unknown>): Promise<unknown> {
    let response: Response;
    try {
      response = await outboundFetch(
        `${this.config.telegramApiOrigin}/bot${this.config.telegramBotToken}/${method}`,
        {
          name: "bots.telegram",
          // The package's own limit, in ms (`telegramTimeoutMs`), as the `Duration` outboundFetch takes.
          timeout: Duration.parse(`${this.config.telegramTimeoutMs}ms`),
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
      );
    } catch {
      // A timeout and an unreachable Telegram are both status 0; the cause is dropped so no URL (the token) leaks.
      throw TelegramApiError.create({ method, status: 0 });
    }
    let answer: Answer | undefined;
    try {
      answer = (await response.json()) as Answer;
    } catch {
      answer = undefined;
    }
    if (!response.ok || answer?.ok !== true)
      throw TelegramApiError.create({
        method,
        status: response.status,
        ...(answer?.description === undefined ? {} : { description: answer.description }),
      });
    return answer.result;
  }
}
