/**
 * Stackra file contract:
 * Purpose: `TelegramLinkService`, linking a Telegram account to a member by one-time code: issue a code for a chat
 *          (`/start`), confirm it as the signed-in member, and unlink.
 * Boundary: isomorphic, over the `TelegramLinks` port and `BotsConfig`; the dashboard settings arrive as
 *           `TelegramAccess`. A code is 32 random bytes kept only as its SHA-256, valid for
 *           `access.linkCodeMinutes` and, when `access.linkCodeSingleUse`, once: a reused, expired or unknown code is
 *           one `TelegramLinkCodeInvalidError`. One Telegram account links to one member (`TelegramAlreadyLinkedError`
 *           otherwise); a member's new link replaces their earlier one. The allow-list is checked at confirmation
 *           against both the member's user id and the code's Telegram user id, since the setting may list either.
 *           The audit entries come from the confirm and unlink actions (the pipeline audits every action); this
 *           service never logs a code or a Telegram id.
 * Runtime: isomorphic
 * Governing contract: STA-3700 (one-time code linking, allow-list switch).
 */
import { Service } from "@stackra/container";

import type { BotsConfig } from "#config/bots.config";
import type { TelegramLinks } from "#contracts/ports/telegram-links.port";
import type { TelegramLink } from "#contracts/types/telegram-link.type";
import { TelegramAlreadyLinkedError } from "#core/errors/telegram-already-linked.error";
import { TelegramLinkCodeInvalidError } from "#core/errors/telegram-link-code-invalid.error";
import { TelegramNotAllowedError } from "#core/errors/telegram-not-allowed.error";
import { TelegramOffError } from "#core/errors/telegram-off.error";
import { hashLinkCode } from "#core/functions/hash-link-code.function";
import { isTelegramAllowed } from "#core/functions/is-telegram-allowed.function";
import { newLinkCode } from "#core/functions/new-link-code.function";
import { telegramLanguageOf } from "#core/functions/telegram-language-of.function";
import type { IssuedLinkCode } from "#core/types/issued-link-code.type";
import type { TelegramAccess } from "#core/types/telegram-access.type";

/**
 * Issues and confirms link codes.
 *
 * @example
 * const { confirmUrl } = await links.issueCode({ telegramUserId, chatId }, access, now);
 * const link = await links.confirm({ code, userId: actor.id }, access, now);
 */
export class TelegramLinkService extends Service {
  /** Where codes and links are kept. */
  private readonly links: TelegramLinks;

  /** The switch, the link page and the languages. */
  private readonly config: BotsConfig;

  /**
   * @param links - where codes and links are kept.
   * @param config - the bots configuration.
   */
  constructor(links: TelegramLinks, config: BotsConfig) {
    super();
    this.links = links;
    this.config = config;
  }

  /** Whether the bot runs: switched on and given a token. */
  isOn(): boolean {
    return this.config.telegramEnabled && this.config.telegramBotToken !== "";
  }

  /**
   * A new code for the chat that sent `/start`, stored as its hash.
   *
   * @throws TelegramOffError when the bot is off.
   */
  async issueCode(
    chat: {
      readonly telegramUserId: string;
      readonly chatId: string;
      readonly languageCode?: string;
    },
    access: TelegramAccess,
    now: Date,
  ): Promise<IssuedLinkCode> {
    this.assertOn();
    const code = newLinkCode();
    const expiresAt = new Date(now.getTime() + access.linkCodeMinutes * 60_000);
    await this.links.saveCode({
      codeHash: await hashLinkCode(code),
      telegramUserId: chat.telegramUserId,
      chatId: chat.chatId,
      language: telegramLanguageOf(chat.languageCode, this.config.telegramLanguages),
      createdAt: now,
      expiresAt,
    });
    const base = this.config.telegramLinkUrl;
    const confirmUrl =
      base === "" ? "" : `${base}${base.includes("?") ? "&" : "?"}code=${encodeURIComponent(code)}`;
    return { code, confirmUrl, expiresAt };
  }

  /**
   * Links the code's Telegram account to member `userId`.
   *
   * @returns the new link.
   * @throws TelegramOffError when the bot is off; TelegramNotAllowedError when the allow-list keeps the member out;
   *         TelegramLinkCodeInvalidError when the code is unknown, expired or spent; TelegramAlreadyLinkedError when
   *         the Telegram account is another member's.
   */
  async confirm(
    input: { readonly code: string; readonly userId: string },
    access: TelegramAccess,
    now: Date,
  ): Promise<TelegramLink> {
    this.assertOn();
    const code = await this.links.takeCode(await hashLinkCode(input.code), now, {
      singleUse: access.linkCodeSingleUse,
    });
    if (code === null) throw TelegramLinkCodeInvalidError.create();
    // Checked after the code is read, because the allow-list may name the Telegram account rather than the member.
    // A refused code stays spent (the refusal rolls back with the action's transaction on a durable driver).
    if (!isTelegramAllowed(access, { userId: input.userId, telegramUserId: code.telegramUserId }))
      throw TelegramNotAllowedError.create();
    const taken = await this.links.findByTelegramUser(code.telegramUserId);
    if (taken !== null && taken.userId !== input.userId) throw TelegramAlreadyLinkedError.create();
    const link: TelegramLink = {
      userId: input.userId,
      telegramUserId: code.telegramUserId,
      chatId: code.chatId,
      language: code.language,
      linkedAt: now,
    };
    await this.links.link(link);
    return link;
  }

  /**
   * Removes member `userId`'s link.
   *
   * @returns the removed link, or null when there was none.
   */
  async unlink(userId: string): Promise<TelegramLink | null> {
    return this.links.unlink(userId);
  }

  /** The link of a Telegram user, or null. */
  async linkOf(telegramUserId: string): Promise<TelegramLink | null> {
    return this.links.findByTelegramUser(telegramUserId);
  }

  /** The link of a member, or null. */
  async linkOfMember(userId: string): Promise<TelegramLink | null> {
    return this.links.findByUser(userId);
  }

  /**
   * Refuses while the bot is off.
   *
   * @throws TelegramOffError when the bot is off.
   */
  private assertOn(): void {
    if (!this.isOn()) throw TelegramOffError.create();
  }
}
