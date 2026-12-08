/**
 * Stackra file contract:
 * Purpose: `readTelegramUpdate`, an inbound webhook body (raw text) read as a `TelegramUpdate`, or null when it is not
 *          JSON or not an update.
 * Boundary: a pure function over `TELEGRAM_UPDATE_SCHEMA`; it never throws, so the webhook can acknowledge and drop
 *           a body it cannot read (Telegram would otherwise retry it for a day). Fields the module does not read are
 *           left out of the result.
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#update
 */
import type { TelegramMessage } from "#contracts/types/telegram-message.type";
import type { TelegramSender } from "#contracts/types/telegram-sender.type";
import type { TelegramUpdate } from "#contracts/types/telegram-update.type";
import { TELEGRAM_UPDATE_SCHEMA } from "#core/constants/telegram-update-schema.constant";

/** The parsed shape of a message. */
type RawMessage = NonNullable<ReturnType<typeof TELEGRAM_UPDATE_SCHEMA.parse>["message"]>;

/** The parsed shape of a sender. */
type RawSender = NonNullable<RawMessage["from"]>;

/** A parsed sender in this package's shape. */
function senderOf(raw: RawSender): TelegramSender {
  return {
    id: raw.id,
    isBot: raw.is_bot,
    ...(raw.language_code === undefined ? {} : { languageCode: raw.language_code }),
  };
}

/** A parsed message in this package's shape. */
function messageOf(raw: RawMessage): TelegramMessage {
  return {
    messageId: raw.message_id,
    chat: { id: raw.chat.id, type: raw.chat.type },
    ...(raw.from === undefined ? {} : { from: senderOf(raw.from) }),
    ...(raw.text === undefined ? {} : { text: raw.text }),
  };
}

/**
 * The update in `body`, or null.
 *
 * @example
 * const update = readTelegramUpdate(await request.text());
 */
export function readTelegramUpdate(body: string): TelegramUpdate | null {
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return null;
  }
  const parsed = TELEGRAM_UPDATE_SCHEMA.safeParse(json);
  if (!parsed.success) return null;
  const raw = parsed.data;
  const query = raw.callback_query;
  return {
    updateId: raw.update_id,
    ...(raw.message === undefined ? {} : { message: messageOf(raw.message) }),
    ...(query === undefined
      ? {}
      : {
          callbackQuery: {
            id: query.id,
            from: senderOf(query.from),
            ...(query.data === undefined ? {} : { data: query.data }),
            ...(query.message === undefined ? {} : { message: messageOf(query.message) }),
          },
        }),
  };
}
