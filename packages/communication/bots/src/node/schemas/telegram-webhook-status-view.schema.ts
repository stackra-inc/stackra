/**
 * Stackra file contract:
 * Purpose: `TelegramWebhookStatusView`, what the ops console shows for the Telegram webhook: its health, the URL
 *          Telegram holds, the URL this host expects, the updates waiting and Telegram's last delivery error.
 * Boundary: a schema class; the bot token and the secret token are never in it.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3700.
 */
import { Enum } from "@stackra/contracts";
import { Int, registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { TelegramWebhookHealth } from "#contracts/enums/telegram-webhook-health.enum";

/**
 * The webhook's status.
 *
 * @example
 * return TelegramWebhookStatusView.create(await this.webhook.status(ctx.now()));
 */
export class TelegramWebhookStatusView extends Schema {
  /** Updates Telegram holds, not yet delivered. */
  @Int({ min: 0 })
  pendingUpdateCount!: number;

  /** The console's word for it. */
  health!: TelegramWebhookHealth;

  /** The URL Telegram holds; empty when none. */
  url!: string;

  /** The URL this host expects. */
  expectedUrl!: string;

  /** Telegram's text of the last delivery error. */
  lastErrorMessage?: string;

  /** When it happened. */
  lastErrorAt?: Date;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    TelegramWebhookStatusView,
    z.object({
      health: z.enum(Enum.values(TelegramWebhookHealth)),
      url: z.string(),
      expectedUrl: z.string(),
      pendingUpdateCount: z.number().int().nonnegative(),
      lastErrorMessage: z.string().optional(),
      lastErrorAt: z.date().optional(),
    }),
  ],
]);
