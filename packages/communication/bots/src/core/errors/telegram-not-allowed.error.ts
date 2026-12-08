/**
 * Stackra file contract:
 * Purpose: `TelegramNotAllowedError`, the refusal when the allow-list is on and the member is not on it.
 * Boundary: a refusal (`forbidden`); code `telegram_not_allowed`, derived from the class name; no details, so nothing
 *           of a code, a token or a Telegram id travels with it. The text is
 *           `bots::errors.telegram_not_allowed.message`. The bot answers such an account one generic reply and nothing
 *           else.
 * Runtime: isomorphic
 * Governing contract: STA-3700; ADR 0140 (envelope and kinds); ADR 0328 (`create`).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Thrown by the Telegram bot module.
 *
 * @example
 * throw TelegramNotAllowedError.create();
 */
export class TelegramNotAllowedError extends Refusal({
  kind: ErrorKind.Forbidden,
  retryable: false,
}) {}
