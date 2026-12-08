/**
 * Stackra file contract:
 * Purpose: `RegisterTelegramWebhookInput`, the input of `bots.telegram_webhook.register`: the reason the staff member
 *          gives, kept in the audit entry.
 * Boundary: a schema class; the reason is required (3 to 500 characters), as every ops change carries one.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3700.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * Why the webhook is (re)registered.
 *
 * @example
 * RegisterTelegramWebhookInput.create({ reason: "Moved the API to the new host" });
 */
export class RegisterTelegramWebhookInput extends Schema {
  /** The reason, for the audit entry. */
  reason!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [RegisterTelegramWebhookInput, z.object({ reason: z.string().trim().min(3).max(500) })],
]);
