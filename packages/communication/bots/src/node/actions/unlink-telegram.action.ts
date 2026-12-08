/**
 * Stackra file contract:
 * Purpose: `UnlinkTelegramAction`, `bots.telegram_link.unlink@1`: the signed-in member removes their Telegram link;
 *          the chat is told.
 * Boundary: the caller unlinks their own account only. Idempotent: with no link it changes nothing and answers
 *           `linked: false`. The pipeline writes the audit entry; this action adds `channel: telegram` and never a
 *           Telegram id. The chat is told after commit.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0136 (decision 5); STA-3700 (unlinking writes an
 *                     audit event).
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";

import type { TelegramBotService } from "#core/services/telegram-bot.service";
import type { TelegramLinkService } from "#core/services/telegram-link.service";
import { TelegramLinkPermissions } from "#node/access/telegram-link.permissions";
import { TelegramLinkOutput } from "#node/schemas/telegram-link-output.schema";
import type { UnlinkTelegramInput } from "#node/schemas/unlink-telegram-input.schema";

/**
 * Removes the caller's Telegram link.
 *
 * @example
 * await pipeline.execute(UnlinkTelegramAction, {}, { actor });
 */
export class UnlinkTelegramAction extends Action({
  key: "telegram_link.unlink",
  permission: TelegramLinkPermissions.unlink,
  actors: [ActorKind.User],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Delete, path: "/app/bots/telegram/link" },
}) {
  /** Removes the link. */
  private readonly links: TelegramLinkService;

  /** Tells the chat. */
  private readonly bot: TelegramBotService;

  /**
   * @param links - removes the link.
   * @param bot - tells the chat.
   */
  constructor(links: TelegramLinkService, bot: TelegramBotService) {
    super();
    this.links = links;
    this.bot = bot;
  }

  /** Unlinks the caller. */
  async handle(_input: UnlinkTelegramInput, ctx: ActionContext): Promise<TelegramLinkOutput> {
    const removed = await this.links.unlink(ctx.actor.id);
    if (removed !== null) {
      ctx.audit({ channel: "telegram", operation: "unlinked" });
      ctx.afterCommit(() => this.bot.announceUnlinked(removed));
    }
    return TelegramLinkOutput.create({ linked: false });
  }
}
