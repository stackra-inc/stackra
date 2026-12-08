/**
 * Stackra file contract:
 * Purpose: `TelegramButtonInvalidError`, the refusal of a button Telegram would refuse: a Mini App or link URL that is
 *          not `https`, or callback data longer than 64 bytes.
 * Boundary: a refusal (`validation`); code `telegram_button_invalid`, derived from the class name. `reason` names the
 *           rule (`https_required`, `callback_data_too_long`); the URL and the data are not carried. The text is
 *           `bots::errors.telegram_button_invalid.message`.
 * Runtime: isomorphic
 * Governing contract: STA-3700; ADR 0140 (envelope and kinds); https://core.telegram.org/bots/api#inlinekeyboardbutton
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Thrown by the button builders, before Telegram refuses the whole message.
 *
 * @example
 * throw TelegramButtonInvalidError.create({ reason: "https_required" });
 */
export class TelegramButtonInvalidError extends Refusal({
  kind: ErrorKind.Validation,
  retryable: false,
}) {
  /** The rule the button breaks: `https_required` or `callback_data_too_long`. */
  reason!: string;
}
