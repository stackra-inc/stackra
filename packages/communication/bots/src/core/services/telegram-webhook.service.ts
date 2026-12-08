/**
 * Stackra file contract:
 * Purpose: `TelegramWebhookService`, the webhook's three jobs: receive a delivery (secret token, size, parse, take
 *          each update id once), register the webhook and the command menus from the ops console, and report its
 *          status there.
 * Boundary: isomorphic, over the `TelegramBotApi` and `TelegramUpdateClaims` ports and `BotsConfig`. While the bot is
 *           off a delivery is `TelegramOffError` (the route answers 404, as if absent); a missing or wrong secret token
 *           is `TelegramSecretTokenInvalidError` (401), checked in constant time before the body is read. A body that
 *           is too large or not an update is acknowledged as `ignored`, so Telegram does not retry it. Registration
 *           sets the URL, the secret token, `message` and `callback_query` only, and drops updates queued meanwhile.
 *           Neither the token, the secret nor an update body is logged.
 * Runtime: isomorphic
 * Governing contract: STA-3700 (webhook registration from the ops console; the secret token on every call);
 *                     https://core.telegram.org/bots/api#setwebhook
 */
import { Service } from "@stackra/container";

import type { BotsConfig } from "#config/bots.config";
import type { TelegramBotApi } from "#contracts/ports/telegram-bot-api.port";
import type { TelegramUpdateClaims } from "#contracts/ports/telegram-update-claims.port";
import type { TelegramBotCommand } from "#contracts/types/telegram-bot-command.type";
import { TELEGRAM_ALLOWED_UPDATES } from "#core/constants/telegram-allowed-updates.constant";
import { TELEGRAM_SECRET_TOKEN_HEADER } from "#core/constants/telegram-secret-token-header.constant";
import { TelegramOffError } from "#core/errors/telegram-off.error";
import { TelegramSecretTokenInvalidError } from "#core/errors/telegram-secret-token-invalid.error";
import { readTelegramUpdate } from "#core/functions/read-telegram-update.function";
import { sameSecretToken } from "#core/functions/same-secret-token.function";
import { telegramWebhookHealth } from "#core/functions/telegram-webhook-health.function";
import type { TelegramDelivery } from "#core/types/telegram-delivery.type";
import type { TelegramWebhookStatus } from "#core/types/telegram-webhook-status.type";

/**
 * Receives, registers and checks the webhook.
 *
 * @example
 * const delivery = await webhook.receive({ headers, body: await request.text() }, now);
 * if (delivery.outcome === "accepted") ctx.waitUntil(bot.dispatch(delivery.update, access, now));
 */
export class TelegramWebhookService extends Service {
  /** Telegram's Bot API. */
  private readonly api: TelegramBotApi;

  /** Takes each update id once. */
  private readonly claims: TelegramUpdateClaims;

  /** The switch, the secrets, the URL and the limits. */
  private readonly config: BotsConfig;

  /**
   * @param api - Telegram's Bot API.
   * @param claims - takes each update id once.
   * @param config - the bots configuration.
   */
  constructor(api: TelegramBotApi, claims: TelegramUpdateClaims, config: BotsConfig) {
    super();
    this.api = api;
    this.claims = claims;
    this.config = config;
  }

  /**
   * Checks and takes one delivery.
   *
   * @param delivery - the request headers (names in lower case) and the raw body.
   * @throws TelegramOffError while the bot is off; TelegramSecretTokenInvalidError when the secret token is missing
   *         or wrong.
   */
  async receive(
    delivery: { readonly headers: Readonly<Record<string, string>>; readonly body: string },
    now: Date,
  ): Promise<TelegramDelivery> {
    if (!this.config.telegramEnabled || this.config.telegramBotToken === "")
      throw TelegramOffError.create();
    const token = delivery.headers[TELEGRAM_SECRET_TOKEN_HEADER] ?? "";
    if (!(await sameSecretToken(this.config.telegramWebhookSecret, token)))
      throw TelegramSecretTokenInvalidError.create();
    if (new TextEncoder().encode(delivery.body).length > this.config.telegramMaxUpdateBytes)
      return { outcome: "ignored" };
    const update = readTelegramUpdate(delivery.body);
    if (update === null) return { outcome: "ignored" };
    if (!(await this.claims.claim(update.updateId, now)))
      return { outcome: "duplicate", updateId: update.updateId };
    return { outcome: "accepted", update };
  }

  /**
   * Registers the webhook at `BotsConfig.telegramWebhookUrl` and sets the command menu of each language (the first
   * configured language's menu is also the default menu).
   *
   * @returns the status after registration.
   * @throws TelegramOffError while the bot is off or the webhook URL or secret is unset; TelegramApiError when
   *         Telegram refuses.
   */
  async register(
    menus: Readonly<Record<string, readonly TelegramBotCommand[]>>,
    now: Date,
  ): Promise<TelegramWebhookStatus> {
    const { telegramWebhookUrl: url, telegramWebhookSecret: secretToken } = this.config;
    if (
      !this.config.telegramEnabled ||
      this.config.telegramBotToken === "" ||
      url === "" ||
      secretToken === ""
    )
      throw TelegramOffError.create();
    await this.api.setWebhook({
      url,
      secretToken,
      allowedUpdates: TELEGRAM_ALLOWED_UPDATES,
      dropPendingUpdates: true,
    });
    const [fallback] = this.config.telegramLanguages;
    for (const language of this.config.telegramLanguages) {
      const commands = menus[language];
      if (commands === undefined) continue;
      await this.api.setMyCommands(commands, language === fallback ? undefined : language);
    }
    return this.status(now);
  }

  /**
   * The webhook's status as Telegram holds it, compared with this host's URL.
   *
   * @throws TelegramOffError while no bot token is set; TelegramApiError when Telegram cannot be reached.
   */
  async status(now: Date): Promise<TelegramWebhookStatus> {
    if (this.config.telegramBotToken === "") throw TelegramOffError.create();
    const info = await this.api.getWebhookInfo();
    const expectedUrl = this.config.telegramWebhookUrl;
    return {
      health: telegramWebhookHealth(
        info,
        expectedUrl,
        now,
        this.config.telegramWebhookErrorWindowMs,
      ),
      url: info.url,
      expectedUrl,
      pendingUpdateCount: info.pendingUpdateCount,
      ...(info.lastErrorMessage === undefined ? {} : { lastErrorMessage: info.lastErrorMessage }),
      ...(info.lastErrorAt === undefined ? {} : { lastErrorAt: info.lastErrorAt }),
    };
  }
}
