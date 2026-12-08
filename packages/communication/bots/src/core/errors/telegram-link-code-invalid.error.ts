/**
 * Stackra file contract:
 * Purpose: `TelegramLinkCodeInvalidError`, the refusal of a link code that is unknown, expired or already used.
 * Boundary: a refusal (`failed_precondition`); code `telegram_link_code_invalid`, derived from the class name; no
 *           details, so nothing of a code, a token or a Telegram id travels with it. The text is
 *           `bots::errors.telegram_link_code_invalid.message`. The three cases answer alike, so a guess learns nothing.
 * Runtime: isomorphic
 * Governing contract: STA-3700; ADR 0140 (envelope and kinds); ADR 0328 (`create`).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Thrown by the Telegram bot module.
 *
 * @example
 * throw TelegramLinkCodeInvalidError.create();
 */
export class TelegramLinkCodeInvalidError extends Refusal({
  kind: ErrorKind.FailedPrecondition,
  retryable: false,
}) {}
