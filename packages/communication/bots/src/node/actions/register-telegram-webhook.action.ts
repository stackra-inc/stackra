/**
 * Stackra file contract:
 * Purpose: `RegisterTelegramWebhookAction`, `bots.telegram_webhook.register@1`: platform staff register the Telegram
 *          bot's webhook at this host's URL and set its command menus from the ops console, instead of by hand with
 *          `curl`; the answer is the webhook's status afterwards.
 * Boundary: a system permission (platform staff only), with a reason kept in the audit entry. The URL and the secret
 *           token come from `BotsConfig` (runway and the `BOTS_TELEGRAM_WEBHOOK_SECRET` secret), never from the
 *           input, so the console cannot point the bot elsewhere. The menus are `/start` and `/unlink` in every
 *           configured language, from the package's words. Calls Telegram inside the call: registration is not
 *           part of a database transaction.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0136 (decision 5); STA-3700 (webhook registration
 *                     from the ops console).
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, ApiArea, HttpMethod } from "@stackra/contracts";

import type { BotsConfig } from "#config/bots.config";
import type { TelegramBotCommand } from "#contracts/types/telegram-bot-command.type";
import { TELEGRAM_COMMANDS } from "#core/constants/telegram-commands.constant";
import type { TelegramWebhookService } from "#core/services/telegram-webhook.service";
import { TelegramWebhookPermissions } from "#node/access/telegram-webhook.permissions";
import type { RegisterTelegramWebhookInput } from "#node/schemas/register-telegram-webhook-input.schema";
import { TelegramWebhookStatusView } from "#node/schemas/telegram-webhook-status-view.schema";

/**
 * Registers the webhook.
 *
 * @example
 * await pipeline.execute(RegisterTelegramWebhookAction, { reason: "New API host" }, { actor });
 */
export class RegisterTelegramWebhookAction extends Action({
  key: "telegram_webhook.register",
  permission: TelegramWebhookPermissions.register,
  area: ApiArea.Platform,
  actors: [ActorKind.User],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Post, path: "/platform/bots/telegram/webhook" },
}) {
  /** Sets the webhook and the menus. */
  private readonly webhook: TelegramWebhookService;

  /** The configured languages. */
  private readonly config: BotsConfig;

  /**
   * @param webhook - sets the webhook and the menus.
   * @param config - the configured languages.
   */
  constructor(webhook: TelegramWebhookService, config: BotsConfig) {
    super();
    this.webhook = webhook;
    this.config = config;
  }

  /**
   * Registers, then reads the status back.
   *
   * @throws TelegramOffError when the bot is off or its URL or secret is unset; TelegramApiError when Telegram
   *         refuses.
   */
  async handle(
    input: RegisterTelegramWebhookInput,
    ctx: ActionContext,
  ): Promise<TelegramWebhookStatusView> {
    ctx.audit({ channel: "telegram", operation: "webhook_registered", reason: input.reason });
    const menus: Record<string, readonly TelegramBotCommand[]> = {};
    for (const language of this.config.telegramLanguages) {
      const commands = TELEGRAM_COMMANDS[language];
      if (commands !== undefined) menus[language] = commands;
    }
    const status = await this.webhook.register(menus, ctx.now());
    return TelegramWebhookStatusView.create({ ...status });
  }
}
