/**
 * Stackra file contract:
 * Purpose: `urlButton`, a button that opens an `https` link in the browser (after Telegram's "Open link?" prompt);
 *          use `miniAppButton` to open a page inside Telegram instead.
 * Boundary: a pure function; refuses a URL that is not `https`.
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/api#inlinekeyboardbutton
 */
import type { TelegramButton } from "#contracts/types/telegram-button.type";
import { TelegramButtonInvalidError } from "#core/errors/telegram-button-invalid.error";
import { isHttpsUrl } from "#core/functions/is-https-url.function";

/**
 * A link button.
 *
 * @example
 * urlButton("Read the policy", "https://acme.test/privacy");
 * @throws TelegramButtonInvalidError when `url` is not an `https` URL.
 */
export function urlButton(text: string, url: string): TelegramButton {
  if (!isHttpsUrl(url)) throw TelegramButtonInvalidError.create({ reason: "https_required" });
  return { text, url };
}
