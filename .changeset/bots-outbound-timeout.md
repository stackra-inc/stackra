---
"@stackra/bots": patch
---

`FetchTelegramBotApiDriver` calls the Bot API through `outboundFetch` (ADR 0260 amendment 2026-12-09, STA-3923), bounded by the existing `BotsConfig.telegramTimeoutMs` (default 10000). A timeout or an unreachable Telegram is still `TelegramApiError` with status 0, and the bot token still appears in no error.

Upgrade note: nothing to change; no new config field. `@stackra/bots` now depends on `@stackra/transport`.
