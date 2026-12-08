/**
 * Stackra file contract:
 * Purpose: `FakeTelegramBotApi`, a `TelegramBotApi` for consumers' tests: records every call, holds a webhook as
 *          Telegram would, and fails the next call on request.
 * Boundary: test support only; never bound in production. Messages get increasing ids from 1.
 * Runtime: isomorphic
 * Governing contract: ADR 0269 (tests import @stackra/testing); STA-3700.
 */
import { Driver } from "@stackra/container";

import { TelegramBotApi } from "#contracts/ports/telegram-bot-api.port";
import type { TelegramBotCommand } from "#contracts/types/telegram-bot-command.type";
import type { TelegramOutboundMessage } from "#contracts/types/telegram-outbound-message.type";
import type { TelegramWebhookInfo } from "#contracts/types/telegram-webhook-info.type";
import type { TelegramWebhookRegistration } from "#contracts/types/telegram-webhook-registration.type";
import { TelegramApiError } from "#core/errors/telegram-api.error";

/**
 * Records every call it gets.
 *
 * @example
 * const telegram = new FakeTelegramBotApi();
 * await bot.dispatch(update, access, now);
 * expect(telegram.sent[0]?.text).toContain("link");
 */
export class FakeTelegramBotApi extends Driver(TelegramBotApi) {
  /** The messages sent, in order. */
  readonly sent: TelegramOutboundMessage[] = [];

  /** The callback queries answered. */
  readonly answered: string[] = [];

  /** The command menus set, by language (`default` for the default menu). */
  readonly menus = new Map<string, readonly TelegramBotCommand[]>();

  /** The webhook as Telegram would hold it. */
  webhook: TelegramWebhookInfo = { url: "", pendingUpdateCount: 0 };

  /** The last registration, secret token included, for assertions. */
  registration: TelegramWebhookRegistration | undefined;

  /** When set, the next call fails with this description, then the flag clears. */
  failNext: string | undefined;

  /** Records a message. */
  async sendMessage(message: TelegramOutboundMessage): Promise<number> {
    this.maybeFail("sendMessage");
    this.sent.push(message);
    return this.sent.length;
  }

  /** Records an answer. */
  async answerCallback(callbackQueryId: string): Promise<void> {
    this.maybeFail("answerCallbackQuery");
    this.answered.push(callbackQueryId);
  }

  /** Holds the webhook. */
  async setWebhook(registration: TelegramWebhookRegistration): Promise<void> {
    this.maybeFail("setWebhook");
    this.registration = registration;
    this.webhook = {
      url: registration.url,
      pendingUpdateCount: 0,
      allowedUpdates: registration.allowedUpdates,
    };
  }

  /** The held webhook. */
  async getWebhookInfo(): Promise<TelegramWebhookInfo> {
    this.maybeFail("getWebhookInfo");
    return this.webhook;
  }

  /** Clears the webhook. */
  async deleteWebhook(): Promise<void> {
    this.maybeFail("deleteWebhook");
    this.webhook = { url: "", pendingUpdateCount: 0 };
  }

  /** Records a menu. */
  async setMyCommands(
    commands: readonly TelegramBotCommand[],
    languageCode?: string,
  ): Promise<void> {
    this.maybeFail("setMyCommands");
    this.menus.set(languageCode ?? "default", commands);
  }

  /**
   * Fails once when asked to.
   *
   * @throws TelegramApiError when `failNext` is set.
   */
  private maybeFail(method: string): void {
    if (this.failNext === undefined) return;
    const description = this.failNext;
    this.failNext = undefined;
    throw TelegramApiError.create({ method, status: 400, description });
  }
}
