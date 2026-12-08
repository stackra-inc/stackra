/**
 * Stackra file contract:
 * Purpose: `miniAppButton`, a button that opens an `https` page as a Telegram Mini App, inside the chat, with no
 *          "Open link?" prompt.
 * Boundary: a pure function; refuses a URL that is not `https` (Telegram would refuse the whole message).
 * Runtime: isomorphic
 * Governing contract: STA-3700 (the Mini App button); https://core.telegram.org/bots/webapps
 */
import type { TelegramButton } from "#contracts/types/telegram-button.type";
import { TelegramButtonInvalidError } from "#core/errors/telegram-button-invalid.error";
import { isHttpsUrl } from "#core/functions/is-https-url.function";

/**
 * A Mini App button.
 *
 * @example
 * await telegram.sendMessage({ chatId, text, buttons: [[miniAppButton("Open the app", "https://app.acme.test/")]] });
 * @throws TelegramButtonInvalidError when `url` is not an `https` URL.
 */
export function miniAppButton(text: string, url: string): TelegramButton {
  if (!isHttpsUrl(url)) throw TelegramButtonInvalidError.create({ reason: "https_required" });
  return { text, miniAppUrl: url };
}
