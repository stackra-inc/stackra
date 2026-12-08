/**
 * Stackra file contract:
 * Purpose: `TelegramWebhookStatusQuery`, `bots.telegram_webhook.status`: the ops console's read of the Telegram
 *          webhook: its health against this host's URL, the updates waiting and Telegram's last delivery error.
 * Boundary: a system permission (platform staff only). Asks Telegram on every call (no cache), so the console shows
 *           what Telegram holds now.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 16 and 21); STA-3700 (the ops console checks the webhook and shows its
 *                     status).
 */
import { Query, type QueryContext } from "@stackra/actions";
import { ActorKind, ApiArea, HttpMethod } from "@stackra/contracts";

import type { TelegramWebhookService } from "#core/services/telegram-webhook.service";
import { TelegramWebhookPermissions } from "#node/access/telegram-webhook.permissions";
import type { TelegramWebhookStatusInput } from "#node/schemas/telegram-webhook-status-input.schema";
import { TelegramWebhookStatusView } from "#node/schemas/telegram-webhook-status-view.schema";

/**
 * Reads the webhook's status.
 *
 * @example
 * const { health } = await pipeline.execute(TelegramWebhookStatusQuery, {}, { actor });
 */
export class TelegramWebhookStatusQuery extends Query({
  key: "telegram_webhook.status",
  permission: TelegramWebhookPermissions.read,
  area: ApiArea.Platform,
  actors: [ActorKind.User],
  endpoint: { method: HttpMethod.Get, path: "/platform/bots/telegram/webhook" },
}) {
  /** Reads the webhook from Telegram. */
  private readonly webhook: TelegramWebhookService;

  /**
   * @param webhook - reads the webhook from Telegram.
   */
  constructor(webhook: TelegramWebhookService) {
    super();
    this.webhook = webhook;
  }

  /**
   * The status now.
   *
   * @throws TelegramOffError while no bot token is set; TelegramApiError when Telegram cannot be reached.
   */
  async handle(
    _input: TelegramWebhookStatusInput,
    ctx: QueryContext,
  ): Promise<TelegramWebhookStatusView> {
    return TelegramWebhookStatusView.create({ ...(await this.webhook.status(ctx.now())) });
  }
}
