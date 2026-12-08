/**
 * Stackra file contract:
 * Purpose: `TelegramWebhookStatusInput`, the input of `bots.telegram_webhook.status`: no fields, there is one webhook
 *          per deployment.
 * Boundary: a schema class with no fields.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3700.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/** The status query takes no fields. */
export class TelegramWebhookStatusInput extends Schema {}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[TelegramWebhookStatusInput, z.object({})]]);
