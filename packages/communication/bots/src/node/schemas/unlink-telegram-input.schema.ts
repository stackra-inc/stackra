/**
 * Stackra file contract:
 * Purpose: `UnlinkTelegramInput`, the input of `bots.telegram_link.unlink`: no fields, the caller unlinks their own
 *          account.
 * Boundary: a schema class with no fields.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3700.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/** The unlink action takes no fields. */
export class UnlinkTelegramInput extends Schema {}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[UnlinkTelegramInput, z.object({})]]);
