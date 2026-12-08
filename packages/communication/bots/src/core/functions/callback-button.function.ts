/**
 * Stackra file contract:
 * Purpose: `callbackButton`, a button whose tap comes back to the bot as a `callback_query` with `data`.
 * Boundary: a pure function; refuses data longer than Telegram's 64 bytes (UTF-8), before Telegram would refuse the
 *           whole message.
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#inlinekeyboardbutton
 */
import type { TelegramButton } from "#contracts/types/telegram-button.type";
import { TELEGRAM_CALLBACK_DATA_MAX_BYTES } from "#core/constants/telegram-callback-data-max-bytes.constant";
import { TelegramButtonInvalidError } from "#core/errors/telegram-button-invalid.error";

/**
 * A callback button.
 *
 * @example
 * callbackButton("Approve", "approve:apr_123");
 * @throws TelegramButtonInvalidError when `data` is longer than 64 bytes.
 */
export function callbackButton(text: string, data: string): TelegramButton {
  if (new TextEncoder().encode(data).length > TELEGRAM_CALLBACK_DATA_MAX_BYTES)
    throw TelegramButtonInvalidError.create({ reason: "callback_data_too_long" });
  return { text, callbackData: data };
}
