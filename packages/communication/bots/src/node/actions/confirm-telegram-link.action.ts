/**
 * Stackra file contract:
 * Purpose: `ConfirmTelegramLinkAction`, `bots.telegram_link.confirm@1`: the signed-in member confirms the one-time
 *          code from the bot's link button, which links that Telegram account to them; the chat is told.
 * Boundary: the caller links their own account only (the member is `ctx.actor.id`, never an input). The code is
 *           refused when unknown, expired or spent (`TelegramLinkCodeInvalidError`), and the account when another
 *           member holds it (`TelegramAlreadyLinkedError`) or the allow-list keeps the caller out. The pipeline writes
 *           the audit entry; this action adds `channel: telegram` and never a code or a Telegram id. The chat is told
 *           after commit, so a failed send never undoes the link.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 3, 16 and 21); ADR 0136 (decision 5: every action is audited);
 *                     STA-3700 (linking writes an audit event).
 */
import { Action, type ActionContext, Idempotency } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";
import type { SettingsReader } from "@stackra/settings";

import { BotsSettings } from "#core/bots.settings";
import { telegramAccessOf } from "#core/functions/telegram-access-of.function";
import type { TelegramBotService } from "#core/services/telegram-bot.service";
import type { TelegramLinkService } from "#core/services/telegram-link.service";
import { TelegramLinkPermissions } from "#node/access/telegram-link.permissions";
import type { ConfirmTelegramLinkInput } from "#node/schemas/confirm-telegram-link-input.schema";
import { TelegramLinkOutput } from "#node/schemas/telegram-link-output.schema";

/**
 * Links the code's Telegram account to the caller.
 *
 * @example
 * await pipeline.execute(ConfirmTelegramLinkAction, { code }, { actor });
 */
export class ConfirmTelegramLinkAction extends Action({
  key: "telegram_link.confirm",
  permission: TelegramLinkPermissions.confirm,
  actors: [ActorKind.User],
  idempotency: Idempotency.Optional,
  endpoint: { method: HttpMethod.Post, path: "/app/bots/telegram/link" },
}) {
  /** Spends the code and stores the link. */
  private readonly links: TelegramLinkService;

  /** Tells the chat. */
  private readonly bot: TelegramBotService;

  /** The allow-list and the code's rules. */
  private readonly settings: SettingsReader;

  /**
   * @param links - spends the code and stores the link.
   * @param bot - tells the chat.
   * @param settings - the allow-list and the code's rules.
   */
  constructor(links: TelegramLinkService, bot: TelegramBotService, settings: SettingsReader) {
    super();
    this.links = links;
    this.bot = bot;
    this.settings = settings;
  }

  /**
   * Confirms the code as the caller.
   *
   * @throws TelegramOffError, TelegramNotAllowedError, TelegramLinkCodeInvalidError or TelegramAlreadyLinkedError.
   */
  async handle(input: ConfirmTelegramLinkInput, ctx: ActionContext): Promise<TelegramLinkOutput> {
    const access = telegramAccessOf(await this.settings.get(BotsSettings));
    const link = await this.links.confirm(
      { code: input.code, userId: ctx.actor.id },
      access,
      ctx.now(),
    );
    ctx.audit({ channel: "telegram", operation: "linked" });
    ctx.afterCommit(() => this.bot.announceLinked(link));
    return TelegramLinkOutput.create({ linked: true, language: link.language });
  }
}
