/**
 * Stackra file contract:
 * Purpose: `TelegramLinkOutput`, the answer of the link actions: whether the caller has a Telegram link now, and its
 *          language.
 * Boundary: a schema class; no Telegram id is returned (the page needs none, and it is personal data).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3700.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * The link state after the call.
 *
 * @example
 * return TelegramLinkOutput.create({ linked: true, language: link.language });
 */
export class TelegramLinkOutput extends Schema {
  /** Whether the caller's Telegram account is linked now. */
  linked!: boolean;

  /** The chat's language, when linked. */
  language?: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [TelegramLinkOutput, z.object({ linked: z.boolean(), language: z.string().optional() })],
]);
