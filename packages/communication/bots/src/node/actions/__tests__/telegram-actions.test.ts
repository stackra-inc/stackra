/**
 * Stackra file contract:
 * Purpose: unit tests of the Telegram actions and query: their keys, permissions and routes; confirm links the
 *          caller (never another member), audits `channel: telegram` with no code or Telegram id and tells the chat
 *          after commit; unlink is idempotent; register sets the webhook from config, keeps the reason in the audit,
 *          and answers the status the query also reads.
 * Boundary: test only; the actions are called directly with the real services over memory drivers, the fake Telegram
 *           and a fake action context.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0136 (decision 5); STA-3700 (acceptance criteria 3 and 6).
 */
import { fakeActionContext } from "@stackra/actions/testing";
import { kindOf } from "@stackra/container";
import { ActorKind, ApiArea, HttpMethod } from "@stackra/contracts";
import type { SettingsReader } from "@stackra/settings";
import { describe, expect, it } from "@stackra/testing";

import { BotsConfig } from "#config/bots.config";
import { TelegramWebhookHealth } from "#contracts/enums/telegram-webhook-health.enum";
import { BotsSettings } from "#core/bots.settings";
import { MemoryTelegramLinksDriver } from "#core/drivers/memory-telegram-links.driver";
import { MemoryTelegramUpdateClaimsDriver } from "#core/drivers/memory-telegram-update-claims.driver";
import { TelegramBotService } from "#core/services/telegram-bot.service";
import { TelegramLinkService } from "#core/services/telegram-link.service";
import { TelegramWebhookService } from "#core/services/telegram-webhook.service";
import { TelegramLinkPermissions } from "#node/access/telegram-link.permissions";
import { TelegramWebhookPermissions } from "#node/access/telegram-webhook.permissions";
import { ConfirmTelegramLinkAction } from "#node/actions/confirm-telegram-link.action";
import { RegisterTelegramWebhookAction } from "#node/actions/register-telegram-webhook.action";
import { UnlinkTelegramAction } from "#node/actions/unlink-telegram.action";
import { TelegramWebhookStatusQuery } from "#node/queries/telegram-webhook-status.query";
import { ConfirmTelegramLinkInput } from "#node/schemas/confirm-telegram-link-input.schema";
import { RegisterTelegramWebhookInput } from "#node/schemas/register-telegram-webhook-input.schema";
import { TelegramWebhookStatusInput } from "#node/schemas/telegram-webhook-status-input.schema";
import { UnlinkTelegramInput } from "#node/schemas/unlink-telegram-input.schema";
import { FakeTelegramBotApi } from "#testing/fake-telegram-bot-api.fake";

/** A switched-on bot. */
class OnConfig extends BotsConfig {
  override telegramEnabled = true;

  override telegramBotToken = "123:token";

  override telegramWebhookSecret = "hook-secret";

  override telegramWebhookUrl = "https://api.acme.test/webhooks/telegram";

  override telegramLinkUrl = "https://app.acme.test/telegram/link";
}

/** A settings reader that answers the defaults with the allow-list open. */
const settings = {
  get: async () => Object.assign(new BotsSettings(), { telegramAllowList: "*" }),
} as unknown as SettingsReader;

/** The services over fresh memory drivers. */
function harness() {
  const config = new OnConfig();
  const api = new FakeTelegramBotApi();
  const links = new TelegramLinkService(new MemoryTelegramLinksDriver(), config);
  const bot = new TelegramBotService(links, api, config);
  const webhook = new TelegramWebhookService(api, new MemoryTelegramUpdateClaimsDriver(), config);
  return { config, api, links, bot, webhook };
}

const access = { allowListOn: false, allowList: [], linkCodeMinutes: 10, linkCodeSingleUse: true };

describe("ConfirmTelegramLinkAction and UnlinkTelegramAction", () => {
  it("are the member's link actions under their L2 permissions", () => {
    expect(kindOf(ConfirmTelegramLinkAction)?.options).toMatchObject({
      key: "telegram_link.confirm",
      permission: TelegramLinkPermissions.confirm,
      actors: [ActorKind.User],
      endpoint: { method: HttpMethod.Post, path: "/app/bots/telegram/link" },
    });
    expect(kindOf(UnlinkTelegramAction)?.options).toMatchObject({
      key: "telegram_link.unlink",
      permission: TelegramLinkPermissions.unlink,
      endpoint: { method: HttpMethod.Delete, path: "/app/bots/telegram/link" },
    });
  });

  it("links the caller, audits without ids and tells the chat after commit", async () => {
    const { api, links, bot } = harness();
    const { code } = await links.issueCode(
      { telegramUserId: "42", chatId: "42" },
      access,
      new Date(),
    );
    const ctx = fakeActionContext();
    const output = await new ConfirmTelegramLinkAction(links, bot, settings).handle(
      ConfirmTelegramLinkInput.create({ code }),
      ctx,
    );
    expect({ ...output }).toEqual({ linked: true, language: "en" });
    expect((await links.linkOfMember(ctx.actor.id))?.telegramUserId).toBe("42");
    expect(ctx.recorded.audit).toEqual({ channel: "telegram", operation: "linked" });
    expect(JSON.stringify(ctx.recorded.audit)).not.toContain("42");
    expect(api.sent).toEqual([]);
    for (const work of ctx.recorded.afterCommit) await work();
    expect(api.sent).toHaveLength(1);
  });

  it("unlinks the caller once and changes nothing the second time", async () => {
    const { links, bot } = harness();
    const { code } = await links.issueCode(
      { telegramUserId: "42", chatId: "42" },
      access,
      new Date(),
    );
    const ctx = fakeActionContext();
    await links.confirm({ code, userId: ctx.actor.id }, access, new Date());
    const action = new UnlinkTelegramAction(links, bot);
    expect({ ...(await action.handle(UnlinkTelegramInput.create({}), ctx)) }).toEqual({
      linked: false,
    });
    expect(ctx.recorded.audit).toEqual({ channel: "telegram", operation: "unlinked" });
    const again = fakeActionContext();
    await action.handle(UnlinkTelegramInput.create({}), again);
    expect(again.recorded.audit).toEqual({});
  });
});

describe("RegisterTelegramWebhookAction and TelegramWebhookStatusQuery", () => {
  it("are platform-only, on the platform routes", () => {
    expect(kindOf(RegisterTelegramWebhookAction)?.options).toMatchObject({
      key: "telegram_webhook.register",
      area: ApiArea.Platform,
      permission: TelegramWebhookPermissions.register,
      endpoint: { method: HttpMethod.Post, path: "/platform/bots/telegram/webhook" },
    });
    expect(kindOf(TelegramWebhookStatusQuery)?.options).toMatchObject({
      key: "telegram_webhook.status",
      permission: TelegramWebhookPermissions.read,
      endpoint: { method: HttpMethod.Get, path: "/platform/bots/telegram/webhook" },
    });
  });

  it("registers from config with the reason audited, and the query reads the same status", async () => {
    const { api, config, webhook } = harness();
    const ctx = fakeActionContext();
    const status = await new RegisterTelegramWebhookAction(webhook, config).handle(
      RegisterTelegramWebhookInput.create({ reason: "New API host" }),
      ctx,
    );
    expect(api.registration?.url).toBe("https://api.acme.test/webhooks/telegram");
    expect(api.menus.get("ar")?.map((entry) => entry.command)).toEqual(["start", "unlink"]);
    expect(ctx.recorded.audit).toEqual({
      channel: "telegram",
      operation: "webhook_registered",
      reason: "New API host",
    });
    expect(status.health).toBe(TelegramWebhookHealth.Registered);
    const read = await new TelegramWebhookStatusQuery(webhook).handle(
      TelegramWebhookStatusInput.create({}),
      fakeActionContext(),
    );
    expect({ ...read }).toEqual({ ...status });
  });
});
