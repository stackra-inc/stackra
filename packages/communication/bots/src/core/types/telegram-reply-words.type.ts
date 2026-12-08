/**
 * Stackra file contract:
 * Purpose: `TelegramReplyWords`, the texts the bot module itself sends in one language: the link prompt and its
 *          button, the linked and unlinked notices, the reply to an unlinked account, and the one generic not-allowed
 *          reply.
 * Boundary: a type only. `{minutes}` in `link_prompt` is replaced with the code's lifetime. Keys are snake_case, as
 *           in `assets/lang/<locale>/bots.json` `telegram.replies`.
 * Runtime: isomorphic
 * Governing contract: STA-3700.
 */

/** The texts of one language. */
export interface TelegramReplyWords {
  /** Asks the account to link; `{minutes}` is the code's lifetime. */
  readonly link_prompt: string;

  /** The link button's label. */
  readonly link_button: string;

  /** Said when no link page is configured. */
  readonly link_unavailable: string;

  /** Said once the account is linked. */
  readonly linked: string;

  /** Said once the account is unlinked. */
  readonly unlinked: string;

  /** Answers `/unlink` in the chat, above the button to the app's Telegram page. */
  readonly unlink_prompt: string;

  /** The label of the button to the app's Telegram page. */
  readonly unlink_button: string;

  /** Said to an unlinked account that sends anything but `/start`. */
  readonly not_linked: string;

  /** The one generic reply to an account the allow-list keeps out. */
  readonly not_allowed: string;
}
