/**
 * Stackra file contract:
 * Purpose: `BotsModule`, the root module of @stackra/bots: what it shares with a host's modules (the Telegram link,
 *          webhook and dispatch services). A host takes it by listing the package as a dependency; gen discovers the
 *          actions, the query and the drivers from their folders and base classes and writes the wiring.
 * Boundary: the key is the package key (`bots`), the namespace of every permission, action, setting and i18n key.
 *           No bindings list and no imports. The `TelegramLinks` and `TelegramUpdateClaims` ports bind their memory
 *           drivers until a host binds durable ones (`@Replaces`); `TelegramBotApi` binds the `fetch` driver.
 * Runtime: node
 * Governing contract: ADR 0294 (rule R12, decisions 13 and 16); ADR 0263 (generated wiring); STA-3700.
 */
import { Module } from "@stackra/container";

import { TelegramBotService } from "#core/services/telegram-bot.service";
import { TelegramLinkService } from "#core/services/telegram-link.service";
import { TelegramWebhookService } from "#core/services/telegram-webhook.service";

/**
 * The root module of @stackra/bots; its key is the package name without its scope, in snake_case.
 *
 * @example
 * // services/api/package.json
 * { "dependencies": { "@stackra/bots": "workspace:*" } }
 */
export class BotsModule extends Module({
  imports: [],
  exports: [TelegramLinkService, TelegramWebhookService, TelegramBotService],
}) {}
