/**
 * Stackra file contract:
 * Purpose: `TELEGRAM_UPDATE_SCHEMA`, the zod schema of the part of a Telegram update the bot module reads (Telegram's
 *          own snake_case field names).
 * Boundary: a constant only; `readTelegramUpdate` parses with it and maps the result onto `TelegramUpdate`. Unknown
 *           fields are stripped; ids accept Telegram's integers and are turned into strings.
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#update
 */
import { z } from "zod";

/** A Telegram id (an integer up to 52 bits), as a string. */
const id = z.union([z.number().int(), z.string().regex(/^-?\d+$/u)]).transform(String);

/** A message's sender. */
const user = z.object({
  id,
  is_bot: z.boolean().default(false),
  language_code: z.string().max(35).optional(),
});

/** A chat message. */
const message = z.object({
  message_id: z.number().int(),
  chat: z.object({ id, type: z.enum(["private", "group", "supergroup", "channel"]) }),
  from: user.optional(),
  text: z.string().max(4096).optional(),
});

/** The shipped schema. */
export const TELEGRAM_UPDATE_SCHEMA = z.object({
  update_id: z.number().int().nonnegative(),
  message: message.optional(),
  callback_query: z
    .object({
      id: z.string(),
      from: user,
      data: z.string().max(64).optional(),
      message: message.optional(),
    })
    .optional(),
});
