/**
 * Stackra file contract:
 * Purpose: `TelegramBotService`, the module's share of each accepted update: in a private chat, `/start` from an
 *          unlinked account gets a one-time link button; `/unlink` sends a button to the app's Telegram page, where
 *          the member unlinks through the audited action; any other message from an unlinked account is asked to
 *          link; an account the allow-list keeps out gets the one generic reply; a linked, allowed member's message
 *          or tap is handed back to the app as a `member` turn for its own commands.
 * Boundary: isomorphic, over `TelegramLinkService`, the `TelegramBotApi` port and `BotsConfig`. Group and channel chats
 *           are ignored (a link code must never be posted where others can read it). Every text comes from the words
 *           for the chat's language (`TELEGRAM_WORDS` unless the host calls `useWords`). It never reads or keeps a
 *           message body beyond the command it parses. It never removes a link itself: every unlink runs as
 *           `bots.telegram_link.unlink`, so the action pipeline audits it (STA-3700: link and unlink are audited).
 * Runtime: isomorphic
 * Governing contract: STA-3700 (linking, the allow-list switch, the Mini App button).
 */
import { Service } from "@stackra/container";

import type { BotsConfig } from "#config/bots.config";
import type { TelegramBotApi } from "#contracts/ports/telegram-bot-api.port";
import type { TelegramButton } from "#contracts/types/telegram-button.type";
import type { TelegramLink } from "#contracts/types/telegram-link.type";
import type { TelegramSender } from "#contracts/types/telegram-sender.type";
import type { TelegramUpdate } from "#contracts/types/telegram-update.type";
import { TELEGRAM_WORDS } from "#core/constants/telegram-words.constant";
import { isTelegramAllowed } from "#core/functions/is-telegram-allowed.function";
import { parseTelegramCommand } from "#core/functions/parse-telegram-command.function";
import { telegramLanguageOf } from "#core/functions/telegram-language-of.function";
import { urlButton } from "#core/functions/url-button.function";
import type { TelegramLinkService } from "#core/services/telegram-link.service";
import type { TelegramAccess } from "#core/types/telegram-access.type";
import type { TelegramTurn } from "#core/types/telegram-turn.type";
import type { TelegramReplyWords } from "#core/types/telegram-reply-words.type";
import type { TelegramWords } from "#core/types/telegram-words.type";

/**
 * Dispatches each accepted update.
 *
 * @example
 * const turn = await bot.dispatch(update, access, now);
 * if (turn.kind === "member") await myCommands.handle(turn);
 */
export class TelegramBotService extends Service {
  /** Codes and links. */
  private readonly links: TelegramLinkService;

  /** Telegram's Bot API. */
  private readonly api: TelegramBotApi;

  /** The languages it answers in. */
  private readonly config: BotsConfig;

  /** The texts by language; the shipped English and Arabic until `useWords` replaces them. */
  private words: TelegramWords = TELEGRAM_WORDS;

  /**
   * @param links - codes and links.
   * @param api - Telegram's Bot API.
   * @param config - the bots configuration.
   */
  constructor(links: TelegramLinkService, api: TelegramBotApi, config: BotsConfig) {
    super();
    this.links = links;
    this.api = api;
    this.config = config;
  }

  /** Replaces the texts the module sends (a host's own wording, or more languages). */
  useWords(words: TelegramWords): void {
    this.words = words;
  }

  /** The module's share of `update`; the rest is the app's. */
  async dispatch(update: TelegramUpdate, access: TelegramAccess, now: Date): Promise<TelegramTurn> {
    const message = update.message;
    const query = update.callbackQuery;
    const chat = message?.chat ?? query?.message?.chat;
    const sender = message?.from ?? query?.from;
    if (chat?.type !== "private" || sender === undefined || sender.isBot)
      return { kind: "handled" };
    if (query !== undefined) await this.api.answerCallback(query.id);
    const link = await this.links.linkOf(sender.id);
    const command = parseTelegramCommand(message?.text);
    if (link === null) {
      if (command?.command === "start") await this.sendLinkPrompt(sender, chat.id, access, now);
      else await this.say(chat.id, this.wordsFor(sender.languageCode).not_linked);
      return { kind: "handled" };
    }
    const words = this.wordsOf(link.language);
    if (!isTelegramAllowed(access, { userId: link.userId, telegramUserId: link.telegramUserId })) {
      await this.say(chat.id, words.not_allowed);
      return { kind: "handled" };
    }
    if (command?.command === "unlink") {
      // The chat cannot write an audit entry, so it points the member at the app's Telegram page (the same page that
      // confirms link codes), where `bots.telegram_link.unlink` removes the link and the pipeline audits it.
      const page = this.config.telegramLinkUrl;
      if (page === "") await this.say(chat.id, words.link_unavailable);
      else
        await this.api.sendMessage({
          chatId: chat.id,
          text: words.unlink_prompt,
          buttons: [[urlButton(words.unlink_button, page)]],
        });
      return { kind: "handled" };
    }
    return { kind: "member", link, update, language: link.language };
  }

  /** Tells the chat its link was made (after the confirm action). */
  async announceLinked(link: TelegramLink): Promise<void> {
    await this.say(link.chatId, this.wordsOf(link.language).linked);
  }

  /** Tells the chat its link was removed from the app (after the unlink action). */
  async announceUnlinked(link: TelegramLink): Promise<void> {
    await this.say(link.chatId, this.wordsOf(link.language).unlinked);
  }

  /**
   * Sends `text` with `buttons` to member `link`'s chat, e.g. a notification with a Mini App button.
   *
   * @returns Telegram's id of the message.
   */
  async send(
    link: TelegramLink,
    text: string,
    buttons: readonly (readonly TelegramButton[])[] = [],
  ): Promise<number> {
    return this.api.sendMessage({ chatId: link.chatId, text, buttons });
  }

  /** Issues a code and sends the link button, or says linking is not set up. */
  private async sendLinkPrompt(
    sender: TelegramSender,
    chatId: string,
    access: TelegramAccess,
    now: Date,
  ): Promise<void> {
    const words = this.wordsFor(sender.languageCode);
    const issued = await this.links.issueCode(
      {
        telegramUserId: sender.id,
        chatId,
        ...(sender.languageCode === undefined ? {} : { languageCode: sender.languageCode }),
      },
      access,
      now,
    );
    if (issued.confirmUrl === "") {
      await this.say(chatId, words.link_unavailable);
      return;
    }
    await this.api.sendMessage({
      chatId,
      text: words.link_prompt.replaceAll("{minutes}", String(access.linkCodeMinutes)),
      buttons: [[urlButton(words.link_button, issued.confirmUrl)]],
    });
  }

  /** Sends plain `text`. */
  private async say(chatId: string, text: string): Promise<void> {
    await this.api.sendMessage({ chatId, text });
  }

  /** The words for a Telegram app's language code. */
  private wordsFor(languageCode: string | undefined): TelegramReplyWords {
    return this.wordsOf(telegramLanguageOf(languageCode, this.config.telegramLanguages));
  }

  /** The words of `language`, falling back to the first configured language, then English. */
  private wordsOf(language: string): TelegramReplyWords {
    const [fallback] = this.config.telegramLanguages;
    return (
      this.words[language] ??
      (fallback === undefined ? undefined : this.words[fallback]) ??
      (TELEGRAM_WORDS["en"] as TelegramReplyWords)
    );
  }
}
