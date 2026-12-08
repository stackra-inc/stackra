/**
 * Stackra file contract:
 * Purpose: `TelegramButton`, one inline keyboard button under a bot message: a Mini App button (opens a page inside
 *          Telegram, with no "Open link?" prompt), a plain link, or a callback the bot answers.
 * Boundary: a type only; exactly one of `miniAppUrl`, `url` and `callbackData` is set (`miniAppButton`, `urlButton`
 *           and `callbackButton` build them). A Mini App URL must be `https`; Telegram refuses any other. Callback data
 *           is at most 64 bytes (Telegram's limit), checked by `callbackButton`.
 * Runtime: isomorphic
 * Governing contract: STA-3700 (the Mini App button); https://core.telegram.org/bots/api#inlinekeyboardbutton
 */

/** A button under a bot message. */
export interface TelegramButton {
  /** The button's label, already in the chat's language. */
  readonly text: string;

  /** An `https` page Telegram opens as a Mini App (`web_app`), inside the chat. */
  readonly miniAppUrl?: string;

  /** A link Telegram opens in the browser, after its "Open link?" prompt. */
  readonly url?: string;

  /** Data sent back to the bot as a `callback_query` when tapped (at most 64 bytes). */
  readonly callbackData?: string;
}
