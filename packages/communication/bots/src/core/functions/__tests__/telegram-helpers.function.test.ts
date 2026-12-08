/**
 * Stackra file contract:
 * Purpose: unit tests of the Telegram helper functions: command parsing, the allow-list rule, the button builders,
 *          the constant-time secret check, link codes and their hashes, the webhook health, the language choice, the
 *          settings-to-access conversion and the update reader.
 * Boundary: test only; pure functions over WebCrypto.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3700.
 */
import { describe, expect, it } from "@stackra/testing";

import { TelegramWebhookHealth } from "#contracts/enums/telegram-webhook-health.enum";
import { TelegramButtonInvalidError } from "#core/errors/telegram-button-invalid.error";
import { base64url } from "#core/functions/base64url.function";
import { callbackButton } from "#core/functions/callback-button.function";
import { hashLinkCode } from "#core/functions/hash-link-code.function";
import { isHttpsUrl } from "#core/functions/is-https-url.function";
import { isTelegramAllowed } from "#core/functions/is-telegram-allowed.function";
import { miniAppButton } from "#core/functions/mini-app-button.function";
import { newLinkCode } from "#core/functions/new-link-code.function";
import { parseTelegramCommand } from "#core/functions/parse-telegram-command.function";
import { readTelegramUpdate } from "#core/functions/read-telegram-update.function";
import { sameSecretToken } from "#core/functions/same-secret-token.function";
import { telegramAccessOf } from "#core/functions/telegram-access-of.function";
import { telegramLanguageOf } from "#core/functions/telegram-language-of.function";
import { telegramWebhookHealth } from "#core/functions/telegram-webhook-health.function";
import { urlButton } from "#core/functions/url-button.function";
import type { TelegramAccess } from "#core/types/telegram-access.type";

/** The settings' defaults as access rules. */
const closed: TelegramAccess = {
  allowListOn: true,
  allowList: [],
  linkCodeMinutes: 10,
  linkCodeSingleUse: true,
};

describe("parseTelegramCommand", () => {
  it("reads a command, a bot-addressed command and their arguments", () => {
    expect(parseTelegramCommand("/start")).toEqual({ command: "start", args: "" });
    expect(parseTelegramCommand("  /Start@AcmeBot  xyz ")).toEqual({
      command: "start",
      args: "xyz",
    });
    expect(parseTelegramCommand("/new build a shop\nwith two pages")).toEqual({
      command: "new",
      args: "build a shop\nwith two pages",
    });
  });

  it("gives null for plain text, a bare slash and an absent text", () => {
    expect(parseTelegramCommand("hello")).toBeNull();
    expect(parseTelegramCommand("/")).toBeNull();
    expect(parseTelegramCommand(undefined)).toBeNull();
  });
});

describe("isTelegramAllowed", () => {
  it("allows everyone while the switch is off", () => {
    expect(isTelegramAllowed({ ...closed, allowListOn: false }, { userId: "usr_1" })).toBe(true);
  });

  it("allows nobody with the switch on and an empty list", () => {
    expect(isTelegramAllowed(closed, { userId: "usr_1", telegramUserId: "42" })).toBe(false);
  });

  it("allows a listed member id, a listed Telegram id, or everyone with *", () => {
    expect(isTelegramAllowed({ ...closed, allowList: [" usr_1 "] }, { userId: "usr_1" })).toBe(
      true,
    );
    expect(
      isTelegramAllowed(
        { ...closed, allowList: ["42"] },
        { userId: "usr_2", telegramUserId: "42" },
      ),
    ).toBe(true);
    expect(isTelegramAllowed({ ...closed, allowList: ["*"] }, {})).toBe(true);
    expect(isTelegramAllowed({ ...closed, allowList: ["usr_1"] }, { userId: "usr_2" })).toBe(false);
  });
});

describe("button builders", () => {
  it("builds a Mini App, a link and a callback button", () => {
    expect(miniAppButton("Open", "https://app.acme.test/")).toEqual({
      text: "Open",
      miniAppUrl: "https://app.acme.test/",
    });
    expect(urlButton("Read", "https://acme.test/privacy")).toEqual({
      text: "Read",
      url: "https://acme.test/privacy",
    });
    expect(callbackButton("Approve", "approve:1")).toEqual({
      text: "Approve",
      callbackData: "approve:1",
    });
  });

  it("refuses a URL that is not https and callback data over 64 bytes", () => {
    expect(() => miniAppButton("Open", "http://app.acme.test/")).toThrow(
      TelegramButtonInvalidError,
    );
    expect(() => urlButton("Read", "not a url")).toThrow(TelegramButtonInvalidError);
    expect(() => callbackButton("Go", "é".repeat(33))).toThrow(TelegramButtonInvalidError);
    expect(isHttpsUrl("https://a.test")).toBe(true);
  });
});

describe("sameSecretToken", () => {
  it("matches only the same token, and never an empty expected token", async () => {
    expect(await sameSecretToken("s3cret-token", "s3cret-token")).toBe(true);
    expect(await sameSecretToken("s3cret-token", "s3cret-tokeN")).toBe(false);
    expect(await sameSecretToken("s3cret-token", "")).toBe(false);
    expect(await sameSecretToken("", "")).toBe(false);
  });
});

describe("link codes", () => {
  it("makes 43-character base64url codes that differ each time", () => {
    const a = newLinkCode();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/u);
    expect(newLinkCode()).not.toBe(a);
  });

  it("hashes a code to a stable SHA-256 in base64url", async () => {
    expect(await hashLinkCode("abc")).toBe("ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0");
    expect(base64url(new Uint8Array([251, 255]))).toBe("-_8");
  });
});

describe("telegramWebhookHealth", () => {
  const now = new Date("2026-12-08T10:00:00Z");
  const url = "https://api.acme.test/webhooks/telegram";

  it("names each state", () => {
    expect(telegramWebhookHealth({ url: "", pendingUpdateCount: 0 }, url, now, 3_600_000)).toBe(
      TelegramWebhookHealth.Missing,
    );
    expect(
      telegramWebhookHealth(
        { url: "https://old.test/x", pendingUpdateCount: 0 },
        url,
        now,
        3_600_000,
      ),
    ).toBe(TelegramWebhookHealth.WrongUrl);
    expect(
      telegramWebhookHealth(
        { url, pendingUpdateCount: 3, lastErrorAt: new Date("2026-12-08T09:30:00Z") },
        url,
        now,
        3_600_000,
      ),
    ).toBe(TelegramWebhookHealth.Failing);
    expect(
      telegramWebhookHealth(
        { url, pendingUpdateCount: 0, lastErrorAt: new Date("2026-12-07T09:30:00Z") },
        url,
        now,
        3_600_000,
      ),
    ).toBe(TelegramWebhookHealth.Registered);
  });
});

describe("telegramLanguageOf and telegramAccessOf", () => {
  it("answers in a supported primary language, else the first", () => {
    expect(telegramLanguageOf("ar-EG", ["en", "ar"])).toBe("ar");
    expect(telegramLanguageOf("fr", ["en", "ar"])).toBe("en");
    expect(telegramLanguageOf(undefined, [])).toBe("en");
  });

  it("splits the allow-list text on commas, spaces and lines", () => {
    expect(
      telegramAccessOf({
        telegramAllowListOn: true,
        telegramAllowList: "usr_1, 42\nusr_2  ",
        telegramLinkCodeMinutes: 5,
        telegramLinkCodeSingleUse: false,
      }),
    ).toEqual({
      allowListOn: true,
      allowList: ["usr_1", "42", "usr_2"],
      linkCodeMinutes: 5,
      linkCodeSingleUse: false,
    });
  });
});

describe("readTelegramUpdate", () => {
  it("maps a message update and keeps ids as strings", () => {
    const update = readTelegramUpdate(
      JSON.stringify({
        update_id: 7,
        message: {
          message_id: 3,
          chat: { id: 42, type: "private" },
          from: { id: 42, is_bot: false, language_code: "ar" },
          text: "/start",
          entities: [{ type: "bot_command" }],
        },
      }),
    );
    expect(update).toEqual({
      updateId: 7,
      message: {
        messageId: 3,
        chat: { id: "42", type: "private" },
        from: { id: "42", isBot: false, languageCode: "ar" },
        text: "/start",
      },
    });
  });

  it("maps a callback query", () => {
    expect(
      readTelegramUpdate(
        JSON.stringify({
          update_id: 8,
          callback_query: { id: "cb1", from: { id: 42 }, data: "ok" },
        }),
      ),
    ).toEqual({
      updateId: 8,
      callbackQuery: { id: "cb1", from: { id: "42", isBot: false }, data: "ok" },
    });
  });

  it("gives null for a body that is not JSON or not an update", () => {
    expect(readTelegramUpdate("{")).toBeNull();
    expect(readTelegramUpdate(JSON.stringify({ hello: 1 }))).toBeNull();
  });
});
