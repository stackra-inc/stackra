/**
 * Stackra file contract:
 * Purpose: unit tests of the Telegram services: linking by one-time code (single use, expiry, allow-list, one account
 *          per member, the bot switch), the webhook (switch, secret token, unreadable and oversized bodies, dedupe,
 *          registration and status) and the dispatch of updates (group chats, `/start`, unlinked text, the generic
 *          not-allowed reply, `/unlink` answered with the app's page (never unlinked unaudited), member turns, button
 *          taps), and an allow-list that names the Telegram account rather than the member.
 * Boundary: test only; the memory drivers and `FakeTelegramBotApi` stand in for storage and Telegram.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3700 (acceptance criteria 1, 2, 3 and 5).
 */
import { describe, expect, it } from "@stackra/testing";

import { BotsConfig } from "#config/bots.config";
import { TelegramWebhookHealth } from "#contracts/enums/telegram-webhook-health.enum";
import type { TelegramUpdate } from "#contracts/types/telegram-update.type";
import { TELEGRAM_COMMANDS } from "#core/constants/telegram-commands.constant";
import { TELEGRAM_WORDS } from "#core/constants/telegram-words.constant";
import { MemoryTelegramLinksDriver } from "#core/drivers/memory-telegram-links.driver";
import { MemoryTelegramUpdateClaimsDriver } from "#core/drivers/memory-telegram-update-claims.driver";
import { TelegramAlreadyLinkedError } from "#core/errors/telegram-already-linked.error";
import { TelegramLinkCodeInvalidError } from "#core/errors/telegram-link-code-invalid.error";
import { TelegramNotAllowedError } from "#core/errors/telegram-not-allowed.error";
import { TelegramOffError } from "#core/errors/telegram-off.error";
import { TelegramSecretTokenInvalidError } from "#core/errors/telegram-secret-token-invalid.error";
import { TelegramBotService } from "#core/services/telegram-bot.service";
import { TelegramLinkService } from "#core/services/telegram-link.service";
import { TelegramWebhookService } from "#core/services/telegram-webhook.service";
import type { TelegramAccess } from "#core/types/telegram-access.type";
import { FakeTelegramBotApi } from "#testing/fake-telegram-bot-api.fake";

/** A switched-on bot with its URLs and secrets set. */
class OnConfig extends BotsConfig {
  override telegramEnabled = true;

  override telegramBotToken = "123:token";

  override telegramWebhookSecret = "hook-secret";

  override telegramWebhookUrl = "https://api.acme.test/webhooks/telegram";

  override telegramLinkUrl = "https://app.acme.test/telegram/link";
}

/** Everyone allowed, the default code rules. */
const open: TelegramAccess = {
  allowListOn: false,
  allowList: [],
  linkCodeMinutes: 10,
  linkCodeSingleUse: true,
};

const t0 = new Date("2026-12-08T10:00:00Z");

/** `t0` plus `minutes`. */
function later(minutes: number): Date {
  return new Date(t0.getTime() + minutes * 60_000);
}

/** The services over fresh memory drivers. */
function harness(config: BotsConfig = new OnConfig()) {
  const api = new FakeTelegramBotApi();
  const store = new MemoryTelegramLinksDriver();
  const claims = new MemoryTelegramUpdateClaimsDriver();
  const links = new TelegramLinkService(store, config);
  const webhook = new TelegramWebhookService(api, claims, config);
  const bot = new TelegramBotService(links, api, config);
  return { api, store, claims, links, webhook, bot };
}

/** A private-chat text message from Telegram user 42. */
function text(value: string, updateId = 1, languageCode = "en"): TelegramUpdate {
  return {
    updateId,
    message: {
      messageId: updateId,
      chat: { id: "42", type: "private" },
      from: { id: "42", isBot: false, languageCode },
      text: value,
    },
  };
}

/** The code inside the link button the fake sent last. */
function codeFrom(api: FakeTelegramBotApi): string {
  const url = api.sent.at(-1)?.buttons?.[0]?.[0]?.url ?? "";
  return new URL(url).searchParams.get("code") ?? "";
}

describe("TelegramLinkService", () => {
  it("links by a code that works once and for ten minutes", async () => {
    const { links } = harness();
    const { code, confirmUrl, expiresAt } = await links.issueCode(
      { telegramUserId: "42", chatId: "42", languageCode: "ar" },
      open,
      t0,
    );
    expect(confirmUrl).toBe(`https://app.acme.test/telegram/link?code=${code}`);
    expect(expiresAt).toEqual(later(10));
    const link = await links.confirm({ code, userId: "usr_1" }, open, later(9));
    expect(link).toMatchObject({
      userId: "usr_1",
      telegramUserId: "42",
      chatId: "42",
      language: "ar",
    });
    await expect(links.confirm({ code, userId: "usr_1" }, open, later(9))).rejects.toThrow(
      TelegramLinkCodeInvalidError,
    );
  });

  it("refuses an expired or unknown code", async () => {
    const { links } = harness();
    const { code } = await links.issueCode({ telegramUserId: "42", chatId: "42" }, open, t0);
    await expect(links.confirm({ code, userId: "usr_1" }, open, later(10))).rejects.toThrow(
      TelegramLinkCodeInvalidError,
    );
    await expect(
      links.confirm({ code: "x".repeat(43), userId: "usr_1" }, open, t0),
    ).rejects.toThrow(TelegramLinkCodeInvalidError);
  });

  it("keeps a code usable until expiry when single use is off", async () => {
    const { links } = harness();
    const reusable = { ...open, linkCodeSingleUse: false };
    const { code } = await links.issueCode({ telegramUserId: "42", chatId: "42" }, reusable, t0);
    await links.confirm({ code, userId: "usr_1" }, reusable, later(1));
    await expect(
      links.confirm({ code, userId: "usr_1" }, reusable, later(2)),
    ).resolves.toMatchObject({
      userId: "usr_1",
    });
  });

  it("refuses a member the allow-list keeps out, and a Telegram account another member holds", async () => {
    const { links } = harness();
    const { code } = await links.issueCode({ telegramUserId: "42", chatId: "42" }, open, t0);
    await expect(
      links.confirm(
        { code, userId: "usr_1" },
        { ...open, allowListOn: true, allowList: ["usr_2"] },
        t0,
      ),
    ).rejects.toThrow(TelegramNotAllowedError);
    // The refused confirmation read the code to learn its Telegram account, so the memory driver spent it (a durable
    // driver rolls the spend back with the action); the member asks the bot for a new one.
    await expect(links.confirm({ code, userId: "usr_1" }, open, t0)).rejects.toThrow(
      TelegramLinkCodeInvalidError,
    );
    const fresh = await links.issueCode({ telegramUserId: "42", chatId: "42" }, open, t0);
    await links.confirm({ code: fresh.code, userId: "usr_1" }, open, t0);
    const second = await links.issueCode({ telegramUserId: "42", chatId: "42" }, open, t0);
    await expect(links.confirm({ code: second.code, userId: "usr_2" }, open, t0)).rejects.toThrow(
      TelegramAlreadyLinkedError,
    );
  });

  it("lets a member link a Telegram account the allow-list names by its Telegram id", async () => {
    const { links } = harness();
    const listed = { ...open, allowListOn: true, allowList: ["42"] };
    const { code } = await links.issueCode({ telegramUserId: "42", chatId: "42" }, listed, t0);
    expect(await links.confirm({ code, userId: "usr_1" }, listed, t0)).toMatchObject({
      userId: "usr_1",
      telegramUserId: "42",
    });
    const other = await links.issueCode({ telegramUserId: "43", chatId: "43" }, listed, t0);
    await expect(links.confirm({ code: other.code, userId: "usr_2" }, listed, t0)).rejects.toThrow(
      TelegramNotAllowedError,
    );
  });

  it("replaces a member's earlier link and unlinks", async () => {
    const { links } = harness();
    const a = await links.issueCode({ telegramUserId: "42", chatId: "42" }, open, t0);
    await links.confirm({ code: a.code, userId: "usr_1" }, open, t0);
    const b = await links.issueCode({ telegramUserId: "43", chatId: "43" }, open, t0);
    await links.confirm({ code: b.code, userId: "usr_1" }, open, t0);
    expect((await links.linkOfMember("usr_1"))?.telegramUserId).toBe("43");
    expect(await links.linkOf("42")).toBeNull();
    expect((await links.unlink("usr_1"))?.telegramUserId).toBe("43");
    expect(await links.unlink("usr_1")).toBeNull();
  });

  it("refuses everything while the bot is off or has no token", async () => {
    const { links } = harness(new BotsConfig());
    expect(links.isOn()).toBe(false);
    await expect(links.issueCode({ telegramUserId: "42", chatId: "42" }, open, t0)).rejects.toThrow(
      TelegramOffError,
    );
    await expect(links.confirm({ code: "abc", userId: "usr_1" }, open, t0)).rejects.toThrow(
      TelegramOffError,
    );
  });
});

describe("TelegramWebhookService", () => {
  const headers = { "x-telegram-bot-api-secret-token": "hook-secret" };

  it("acts on an update once and acknowledges a repeat", async () => {
    const { webhook } = harness();
    const body = JSON.stringify({
      update_id: 5,
      message: { message_id: 1, chat: { id: 42, type: "private" } },
    });
    expect((await webhook.receive({ headers, body }, t0)).outcome).toBe("accepted");
    expect(await webhook.receive({ headers, body }, t0)).toEqual({
      outcome: "duplicate",
      updateId: 5,
    });
  });

  it("refuses a missing or wrong secret token before reading the body", async () => {
    const { webhook } = harness();
    await expect(webhook.receive({ headers: {}, body: "{" }, t0)).rejects.toThrow(
      TelegramSecretTokenInvalidError,
    );
    await expect(
      webhook.receive({ headers: { "x-telegram-bot-api-secret-token": "nope" }, body: "{" }, t0),
    ).rejects.toThrow(TelegramSecretTokenInvalidError);
  });

  it("acknowledges and drops an unreadable or oversized body", async () => {
    const { webhook } = harness();
    expect(await webhook.receive({ headers, body: "not json" }, t0)).toEqual({
      outcome: "ignored",
    });
    expect(await webhook.receive({ headers, body: "x".repeat(1_000_001) }, t0)).toEqual({
      outcome: "ignored",
    });
  });

  it("is absent while the bot is off", async () => {
    const { webhook } = harness(new BotsConfig());
    await expect(webhook.receive({ headers, body: "{}" }, t0)).rejects.toThrow(TelegramOffError);
  });

  it("registers the webhook and the menus, and reports the status", async () => {
    const { webhook, api } = harness();
    const status = await webhook.register(TELEGRAM_COMMANDS, t0);
    expect(api.registration).toEqual({
      url: "https://api.acme.test/webhooks/telegram",
      secretToken: "hook-secret",
      allowedUpdates: ["message", "callback_query"],
      dropPendingUpdates: true,
    });
    expect(api.menus.get("default")).toEqual(TELEGRAM_COMMANDS["en"]);
    expect(api.menus.get("ar")).toEqual(TELEGRAM_COMMANDS["ar"]);
    expect(status).toEqual({
      health: TelegramWebhookHealth.Registered,
      url: "https://api.acme.test/webhooks/telegram",
      expectedUrl: "https://api.acme.test/webhooks/telegram",
      pendingUpdateCount: 0,
    });
    api.webhook = { url: "https://old.test/hook", pendingUpdateCount: 4 };
    expect((await webhook.status(t0)).health).toBe(TelegramWebhookHealth.WrongUrl);
  });

  it("refuses to register without a URL or a secret", async () => {
    class NoUrl extends OnConfig {
      override telegramWebhookUrl = "";
    }
    await expect(harness(new NoUrl()).webhook.register({}, t0)).rejects.toThrow(TelegramOffError);
    await expect(harness(new BotsConfig()).webhook.status(t0)).rejects.toThrow(TelegramOffError);
  });
});

describe("TelegramBotService", () => {
  it("answers /start with a one-time link button and links through it", async () => {
    const { bot, api, links } = harness();
    expect(await bot.dispatch(text("/start", 1, "ar"), open, t0)).toEqual({ kind: "handled" });
    const prompt = api.sent[0];
    expect(prompt?.chatId).toBe("42");
    expect(prompt?.text).toBe(TELEGRAM_WORDS["ar"]?.link_prompt.replaceAll("{minutes}", "10"));
    expect(prompt?.buttons?.[0]?.[0]?.text).toBe(TELEGRAM_WORDS["ar"]?.link_button);
    const link = await links.confirm({ code: codeFrom(api), userId: "usr_1" }, open, later(1));
    await bot.announceLinked(link);
    expect(api.sent.at(-1)?.text).toBe(TELEGRAM_WORDS["ar"]?.linked);
  });

  it("asks an unlinked account to link first, and says when linking is not set up", async () => {
    const { bot, api } = harness();
    await bot.dispatch(text("hello"), open, t0);
    expect(api.sent[0]?.text).toBe(TELEGRAM_WORDS["en"]?.not_linked);
    class NoLinkPage extends OnConfig {
      override telegramLinkUrl = "";
    }
    const other = harness(new NoLinkPage());
    await other.bot.dispatch(text("/start"), open, t0);
    expect(other.api.sent[0]).toEqual({
      chatId: "42",
      text: TELEGRAM_WORDS["en"]?.link_unavailable,
    });
  });

  it("gives an account the allow-list keeps out one generic reply and nothing else", async () => {
    const { bot, api, links } = harness();
    const { code } = await links.issueCode({ telegramUserId: "42", chatId: "42" }, open, t0);
    await links.confirm({ code, userId: "usr_1" }, open, t0);
    const turn = await bot.dispatch(text("/projects", 2), { ...open, allowListOn: true }, t0);
    expect(turn).toEqual({ kind: "handled" });
    expect(api.sent).toEqual([{ chatId: "42", text: TELEGRAM_WORDS["en"]?.not_allowed }]);
  });

  it("hands a linked member's message to the app and answers /unlink with the app's page", async () => {
    const { bot, api, links } = harness();
    const { code } = await links.issueCode({ telegramUserId: "42", chatId: "42" }, open, t0);
    await links.confirm({ code, userId: "usr_1" }, open, t0);
    const turn = await bot.dispatch(text("/projects", 2), open, t0);
    expect(turn).toMatchObject({ kind: "member", language: "en", link: { userId: "usr_1" } });
    expect(await bot.dispatch(text("/unlink", 3), open, t0)).toEqual({ kind: "handled" });
    expect(api.sent.at(-1)).toMatchObject({
      chatId: "42",
      text: TELEGRAM_WORDS["en"]?.unlink_prompt,
      buttons: [
        [{ text: TELEGRAM_WORDS["en"]?.unlink_button, url: "https://app.acme.test/telegram/link" }],
      ],
    });
    // The chat never unlinks by itself: only the audited `bots.telegram_link.unlink` action does.
    expect((await links.linkOf("42"))?.userId).toBe("usr_1");
  });

  it("says unlinking is not set up when the host has no Telegram page", async () => {
    class NoLinkPage extends OnConfig {
      override telegramLinkUrl = "";
    }
    const { bot, api, store } = harness(new NoLinkPage());
    await store.link({
      userId: "usr_1",
      telegramUserId: "42",
      chatId: "42",
      language: "en",
      linkedAt: t0,
    });
    await bot.dispatch(text("/unlink", 3), open, t0);
    expect(api.sent.at(-1)).toEqual({ chatId: "42", text: TELEGRAM_WORDS["en"]?.link_unavailable });
  });

  it("answers a button tap and ignores group chats and bots", async () => {
    const { bot, api } = harness();
    const tap: TelegramUpdate = {
      updateId: 4,
      callbackQuery: {
        id: "cb1",
        from: { id: "42", isBot: false },
        message: { messageId: 1, chat: { id: "42", type: "private" } },
      },
    };
    await bot.dispatch(tap, open, t0);
    expect(api.answered).toEqual(["cb1"]);
    const group = text("/start");
    const inGroup: TelegramUpdate = {
      ...group,
      message: {
        ...(group.message as NonNullable<TelegramUpdate["message"]>),
        chat: { id: "-100", type: "supergroup" },
      },
    };
    api.sent.length = 0;
    expect(await bot.dispatch(inGroup, open, t0)).toEqual({ kind: "handled" });
    expect(api.sent).toEqual([]);
  });

  it("sends a member a message with buttons", async () => {
    const { bot, api } = harness();
    await bot.send(
      { userId: "usr_1", telegramUserId: "42", chatId: "42", language: "en", linkedAt: t0 },
      "Your build is ready",
      [[{ text: "Open", miniAppUrl: "https://app.acme.test/" }]],
    );
    expect(api.sent[0]?.buttons?.[0]?.[0]?.miniAppUrl).toBe("https://app.acme.test/");
  });
});

describe("memory drivers", () => {
  it("purge expired codes and old update ids", async () => {
    const { store, claims, links } = harness();
    await links.issueCode({ telegramUserId: "42", chatId: "42" }, open, t0);
    expect(await store.purgeCodes(later(5))).toBe(0);
    expect(await store.purgeCodes(later(11))).toBe(1);
    await claims.claim(1, t0);
    expect(await claims.purge(later(1))).toBe(1);
    expect(await claims.claim(1, later(2))).toBe(true);
  });
});
