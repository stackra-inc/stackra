# @stackra/bots

Stackra bots: the Telegram bot module with one-time-code account linking (single use, ten minutes by default), the allow-list setting, the secret-token check and update dedupe of the webhook, webhook registration and status for the ops console, and Mini App buttons, over the TelegramBotApi, TelegramLinks and TelegramUpdateClaims ports with fetch and memory drivers

**Tier:** `tier:lib` (`packages/communication/bots`). Laid out in the programming model v3 (ADR 0294, 0295).

## Entry points

| Import                    | Holds                                                                                                                       |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `@stackra/bots`           | `BotsConfig`, `BotsSettings`; `TelegramLinkService`, `TelegramWebhookService`, `TelegramBotService`; the button builders     |
|                           | (`miniAppButton`, `urlButton`, `callbackButton`), `parseTelegramCommand`, `readTelegramUpdate`; the errors; the `fetch` and  |
|                           | memory drivers; `TELEGRAM_WORDS` and `TELEGRAM_COMMANDS` (English and Arabic)                                               |
| `@stackra/bots/contracts` | the `TelegramBotApi`, `TelegramLinks` and `TelegramUpdateClaims` ports, `TelegramWebhookHealth`, and the Telegram types     |
| `@stackra/bots/node`      | `BotsModule`; the confirm, unlink and register actions, the webhook status query, their permissions and schemas            |
| `@stackra/bots/testing`   | `FakeTelegramBotApi`                                                                                                        |
| `@stackra/bots/assets/*`  | `assets/lang/{en,ar}/bots.json`                                                                                             |

## The Telegram bot

A member app gets a Telegram bot without building the parts that are easy to get wrong: linking an account, who may use
the bot, and registering the webhook.

### Setup

1. Create the bot with @BotFather and keep its token.
2. Set two secrets: `BOTS_TELEGRAM_BOT_TOKEN` (the token) and `BOTS_TELEGRAM_WEBHOOK_SECRET` (a random 32 to 256
   characters of `A-Z`, `a-z`, `0-9`, `_` and `-`; Telegram sends it back on every delivery).
3. Turn the bot on and give it its two URLs in the host's `src/config/bots.config.ts` (or per environment in runway):

   ```ts
   export class BotsConfig extends BaseBotsConfig {
     override telegramEnabled = true;
     override telegramWebhookUrl = "https://api.acme.test/webhooks/telegram"; // the route below
     override telegramLinkUrl = "https://app.acme.test/telegram/link"; // the page that confirms a code
   }
   ```

4. Serve the webhook route. It answers 404 while the bot is off and 401 for a missing or wrong secret token (checked in
   constant time before the body is read); every other delivery answers 200 at once, so Telegram never retries one the
   host has seen:

   ```ts
   const delivery = await webhook.receive({ headers, body: await request.text() }, now);
   if (delivery.outcome === "accepted") {
     ctx.waitUntil(
       bot.dispatch(delivery.update, telegramAccessOf(await settings.get(BotsSettings)), now).then(myCommands),
     );
   }
   ```

5. In the ops console, run `bots.telegram_webhook.register` (platform staff only, with a reason). It sets the webhook at
   `telegramWebhookUrl` with the secret token, `message` and `callback_query` only, drops queued updates, and sets the
   `/start` and `/unlink` menus in English (default) and Arabic. `bots.telegram_webhook.status` shows the health:
   `registered`, `missing`, `wrong_url` (another environment holds the bot) or `failing` (Telegram reports a delivery
   error within the last hour). No `curl` by hand.

`TelegramLinks` and `TelegramUpdateClaims` bind their memory drivers by default, which keep nothing across a restart and
serve one process. A host with more than one process binds durable drivers (`@Replaces`): `takeCode` must read and
spend a code in one conditional update, and `claim` must be an insert that fails on a repeat.

### Linking by one-time code

- `/start` in a private chat from an unlinked account makes a code (32 random bytes, kept only as its SHA-256) and sends
  a button to `telegramLinkUrl?code=…`. Group chats are ignored, so a code is never posted where others read it.
- The page runs `bots.telegram_link.confirm` as the signed-in member. The code works once and for ten minutes; a
  reused, expired or unknown code is one `telegram_link_code_invalid` refusal. One Telegram account links to one member
  (`telegram_already_linked` otherwise); a member's new link replaces their old one. The chat is told after commit.
- `bots.telegram_link.unlink` in the app removes the link. `/unlink` in the chat answers with a button to the app's
  Telegram page (`telegramLinkUrl`, so that page also offers Unlink), because only an action is audited; the chat
  never removes a link by itself.
- Both actions are audited by the action pipeline with `channel: telegram`; the audit entry never holds a code or a
  Telegram id.
- The allow-list is checked when the code is confirmed, against the member's user id and the code's Telegram user id,
  so listing either one lets the member link.
- The confirm page should show who is signed in and ask before it runs the action, never run it on page load: a code
  sent by someone else links *their* Telegram account to the member who confirms it.

### Settings (dashboard)

| Setting                          | Default | What it does                                                                               |
| -------------------------------- | ------- | ------------------------------------------------------------------------------------------ |
| `bots.telegramAllowListOn`       | on      | Only listed accounts may use the bot; any other linked account gets one generic reply.     |
| `bots.telegramAllowList`         | empty   | Member user ids or Telegram user ids (commas, spaces or lines); `*` allows everyone.       |
| `bots.telegramLinkCodeMinutes`   | 10      | How long a link code stays valid (1 to 60).                                                |
| `bots.telegramLinkCodeSingleUse` | on      | A link code is spent the first time it is used.                                            |

The defaults fail closed: a new bot answers nobody until an admin lists them.

### Buttons and the Mini App

`miniAppButton(text, url)` opens an `https` page inside Telegram as a Mini App, with no "Open link?" prompt;
`urlButton` opens the browser; `callbackButton` comes back as a tap (at most 64 bytes of data). Send them with
`bot.send(link, text, [[miniAppButton("Open", url)]])`.

### Signing a new browser in from the phone (QR)

The Devices and QR "Add device" sign-in (STA-3608, STA-3609) works beside the bot: the new browser shows a QR code, the
member's signed-in phone scans it and approves, and the browser is signed in. The bot never carries the sign-in; a
Mini App button can open the app's Devices page inside Telegram, where a signed-in member approves the new device.

## Tasks

| Task            | Command                                         |
| --------------- | ----------------------------------------------- |
| `build`         | `tsdown`                                        |
| `typecheck`     | `tsc --noEmit`                                  |
| `lint`          | `oxlint .`                                      |
| `test`          | `vitest run`                                    |
| `test:coverage` | `vitest run --coverage` (shared gate: 80/80/70) |
| `format`        | `oxfmt --write .`                               |
| `format:check`  | `oxfmt --check .`                               |
| `clean`         | `rm -rf dist coverage .turbo`                   |

Run one with `pnpm turbo run <task> --filter=@stackra/bots`.
