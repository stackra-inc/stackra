/**
 * Stackra file contract:
 * Purpose: `BOTS_CONFIG_SCHEMA`, the zod schema this package ships for `BotsConfig` (exported as `BotsConfig$`): the
 *          Telegram bot's switch, its two secrets, its URLs, languages and limits.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults; they equal `BotsOptions`' initializers (tested). The bot token and the webhook secret are
 *           secrets (`BOTS_TELEGRAM_BOT_TOKEN`, `BOTS_TELEGRAM_WEBHOOK_SECRET`), never values; empty means unset.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0173; STA-3700.
 */
import { z } from "zod";

/** An absolute `https` URL, or empty for unset. */
const httpsOrEmpty = z.union([z.literal(""), z.url({ protocol: /^https$/u })]);

/** The shipped `BotsConfig$`. */
export const BOTS_CONFIG_SCHEMA = z.object({
  telegramEnabled: z.boolean().default(false),
  telegramBotToken: z.string().default(""),
  telegramWebhookSecret: z
    .string()
    .regex(/^[A-Za-z0-9_-]{0,256}$/u)
    .default(""),
  telegramWebhookUrl: httpsOrEmpty.default(""),
  telegramLinkUrl: httpsOrEmpty.default(""),
  telegramApiOrigin: z.url().default("https://api.telegram.org"),
  telegramLanguages: z.array(z.string().min(2).max(8)).min(1).default(["en", "ar"]),
  telegramMaxUpdateBytes: z.number().int().min(1024).max(10_000_000).default(1_000_000),
  telegramTimeoutMs: z.number().int().min(1).default(10_000),
  telegramWebhookErrorWindowMs: z.number().int().min(0).default(3_600_000),
});
