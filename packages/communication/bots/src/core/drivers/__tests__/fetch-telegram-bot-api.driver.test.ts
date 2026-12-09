/**
 * Stackra file contract:
 * Purpose: unit tests of `FetchTelegramBotApiDriver`: each method posts to the Bot API URL with Telegram's field names
 *          (buttons as an inline keyboard, a Mini App as `web_app`), reads the webhook info, and turns a refusal or
 *          an unreachable Telegram into `TelegramApiError` that never carries the token, and a hanging Telegram into the
 *          same refusal at exactly `telegramTimeoutMs`.
 * Boundary: test only; `fetch` is replaced with a recording stand-in (it receives one `Request`, as `outboundFetch`
 *           passes it) and fake timers stand in for the wait.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3700; ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { BotsConfig } from "#config/bots.config";
import { FetchTelegramBotApiDriver } from "#core/drivers/fetch-telegram-bot-api.driver";
import { TelegramApiError } from "#core/errors/telegram-api.error";

/** A config with a token. */
class TokenConfig extends BotsConfig {
  override telegramBotToken = "123:SECRET";
}

/** Replaces `fetch` with one answer per call; returns the recorded calls. */
function stubFetch(...answers: (object | Error)[]): { url: string; body: unknown }[] {
  const calls: { url: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      // outboundFetch hands the platform one Request.
      calls.push({ url: request.url, body: await request.json() });
      const answer = answers.shift() ?? { ok: true, result: true };
      if (answer instanceof Error) throw answer;
      const status = (answer as { ok?: boolean }).ok === false ? 400 : 200;
      return new Response(JSON.stringify(answer), { status });
    }),
  );
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("FetchTelegramBotApiDriver", () => {
  it("sends a message with an inline keyboard of Mini App, link and callback buttons", async () => {
    const calls = stubFetch({ ok: true, result: { message_id: 77 } });
    const id = await new FetchTelegramBotApiDriver(new TokenConfig()).sendMessage({
      chatId: "42",
      text: "Hi",
      buttons: [
        [
          { text: "App", miniAppUrl: "https://app.test/" },
          { text: "Web", url: "https://web.test/" },
        ],
        [{ text: "Go", callbackData: "go" }],
      ],
    });
    expect(id).toBe(77);
    expect(calls[0]).toEqual({
      url: "https://api.telegram.org/bot123:SECRET/sendMessage",
      body: {
        chat_id: "42",
        text: "Hi",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "App", web_app: { url: "https://app.test/" } },
              { text: "Web", url: "https://web.test/" },
            ],
            [{ text: "Go", callback_data: "go" }],
          ],
        },
      },
    });
  });

  it("sets, reads and deletes the webhook and sets a menu", async () => {
    const calls = stubFetch(
      { ok: true, result: true },
      {
        ok: true,
        result: {
          url: "https://api.test/hook",
          pending_update_count: 2,
          last_error_date: 1_765_000_000,
          last_error_message: "Connection timed out",
        },
      },
    );
    const driver = new FetchTelegramBotApiDriver(new TokenConfig());
    await driver.setWebhook({
      url: "https://api.test/hook",
      secretToken: "s",
      allowedUpdates: ["message"],
      dropPendingUpdates: true,
    });
    expect(await driver.getWebhookInfo()).toEqual({
      url: "https://api.test/hook",
      pendingUpdateCount: 2,
      lastErrorMessage: "Connection timed out",
      lastErrorAt: new Date(1_765_000_000_000),
    });
    await driver.setMyCommands([{ command: "start", description: "Link" }], "ar");
    await driver.answerCallback("cb1", "Done");
    await driver.deleteWebhook();
    expect(calls.map((call) => call.url.split("/").at(-1))).toEqual([
      "setWebhook",
      "getWebhookInfo",
      "setMyCommands",
      "answerCallbackQuery",
      "deleteWebhook",
    ]);
    expect(calls[0]?.body).toEqual({
      url: "https://api.test/hook",
      secret_token: "s",
      allowed_updates: ["message"],
      drop_pending_updates: true,
    });
    expect(calls[2]?.body).toEqual({
      commands: [{ command: "start", description: "Link" }],
      language_code: "ar",
    });
  });

  it("throws TelegramApiError without the token on a refusal or an unreachable Telegram", async () => {
    stubFetch({ ok: false, description: "Bad Request: chat not found" }, new Error("ECONNRESET"));
    const driver = new FetchTelegramBotApiDriver(new TokenConfig());
    const refused = await driver
      .sendMessage({ chatId: "1", text: "x" })
      .catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(TelegramApiError);
    expect(refused).toMatchObject({
      method: "sendMessage",
      status: 400,
      description: "Bad Request: chat not found",
    });
    expect(JSON.stringify(refused)).not.toContain("SECRET");
    const unreachable = await driver.getWebhookInfo().catch((error: unknown) => error);
    expect(unreachable).toMatchObject({ method: "getWebhookInfo", status: 0 });
  });

  it("gives up on a hanging Telegram at exactly telegramTimeoutMs, with status 0 and no token", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      (request: Request) =>
        new Promise((_, reject) => {
          request.signal.addEventListener(
            "abort",
            () => reject(new DOMException("The operation was aborted.", "AbortError")),
            { once: true },
          );
        }),
    );
    class SlowConfig extends TokenConfig {
      override telegramTimeoutMs = 2500;
    }
    const pending = new FetchTelegramBotApiDriver(new SlowConfig())
      .sendMessage({ chatId: "1", text: "x" })
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(2499);
    let settled = false;
    void pending.then(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const error = await pending;
    expect(error).toBeInstanceOf(TelegramApiError);
    expect(error).toMatchObject({ method: "sendMessage", status: 0 });
    expect(JSON.stringify(error)).not.toContain("SECRET");
  });
});
