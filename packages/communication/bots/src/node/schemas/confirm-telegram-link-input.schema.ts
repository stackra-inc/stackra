/**
 * Stackra file contract:
 * Purpose: `ConfirmTelegramLinkInput`, the input of `bots.telegram_link.confirm`: the one-time code from the bot's
 *          link button.
 * Boundary: a schema class; the code is the base64url text `newLinkCode` makes (43 characters), bounded so a long
 *           value is refused before it is hashed.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3700.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * The code to confirm.
 *
 * @example
 * ConfirmTelegramLinkInput.create({ code: new URL(location.href).searchParams.get("code") ?? "" });
 */
export class ConfirmTelegramLinkInput extends Schema {
  /** The one-time code. */
  code!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [ConfirmTelegramLinkInput, z.object({ code: z.string().regex(/^[A-Za-z0-9_-]{16,128}$/u) })],
]);
