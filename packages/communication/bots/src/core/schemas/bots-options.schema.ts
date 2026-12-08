/**
 * Stackra file contract:
 * Purpose: `BotsOptions`, the fields of `BotsConfig`: the Telegram bot's deploy-time switch, its bot token and
 *          webhook secret (secrets), the webhook and link page URLs, the languages it answers in, and its limits.
 * Boundary: a shape class: fields, types and defaults only; it registers `BOTS_CONFIG_SCHEMA` for itself when the
 *           module loads. Per-scope choices an admin changes without a deploy (the allow-list switch and list, the
 *           link code's lifetime and single use) are `BotsSettings`, not config. A host overrides a field in its own
 *           `src/config/bots.config.ts`; runway sets the URLs per environment.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 26); ADR 0146 (configuration layers); ADR 0173; STA-3700.
 */
import { Secret } from "@stackra/config";
import { Int, registerSchemas, Schema } from "@stackra/validation";

import { BOTS_CONFIG_SCHEMA } from "#core/constants/bots-config-schema.constant";

/**
 * The bots options.
 *
 * @example
 * export class BotsConfig extends BaseBotsConfig {
 *   override telegramEnabled = true;
 *   override telegramWebhookUrl = "https://api.acme.test/webhooks/telegram";
 *   override telegramLinkUrl = "https://app.acme.test/telegram/link";
 * }
 */
export class BotsOptions extends Schema {
  /** The bot's token from @BotFather; empty until the secret is set, and the bot stays off while it is. */
  @Secret("BOTS_TELEGRAM_BOT_TOKEN")
  telegramBotToken = "";

  /** The secret token Telegram sends with every delivery; empty refuses every delivery. */
  @Secret("BOTS_TELEGRAM_WEBHOOK_SECRET")
  telegramWebhookSecret = "";

  /** The largest update body accepted, in bytes; a larger one is acknowledged and dropped. */
  @Int({
    min: 1024,
    max: 10_000_000,
  })
  telegramMaxUpdateBytes = 1_000_000;

  /** The longest one Bot API call may take, in milliseconds. */
  @Int({ min: 1 })
  telegramTimeoutMs = 10_000;

  /** How long after Telegram's last delivery error the console shows the webhook as failing, in milliseconds. */
  @Int({ min: 0 })
  telegramWebhookErrorWindowMs = 3_600_000;

  /** Whether the Telegram bot runs; off by default, so a host turns it on deliberately. */
  telegramEnabled = false;

  /** The `https` URL of this host's webhook route, the one registration sets; empty until runway sets it. */
  telegramWebhookUrl = "";

  /** The `https` page where a signed-in member confirms a link code (`?code=` is appended); empty until set. */
  telegramLinkUrl = "";

  /** The Bot API origin; a test points it at a local stand-in. */
  telegramApiOrigin = "https://api.telegram.org";

  /** The languages the bot answers in, the first being the fallback. */
  telegramLanguages: string[] = ["en", "ar"];
}

registerSchemas([[BotsOptions, BOTS_CONFIG_SCHEMA]]);
