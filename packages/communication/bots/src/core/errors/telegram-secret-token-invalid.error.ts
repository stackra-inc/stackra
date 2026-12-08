/**
 * Stackra file contract:
 * Purpose: `TelegramSecretTokenInvalidError`, the refusal of a webhook delivery whose `X-Telegram-Bot-Api-Secret-Token`
 *          header is missing or wrong.
 * Boundary: a refusal (`unauthenticated`); code `telegram_secret_token_invalid`, derived from the class name; no
 *           details, so nothing of a code, a token or a Telegram id travels with it. The text is
 *           `bots::errors.telegram_secret_token_invalid.message`. Checked in constant time before the body is read.
 * Runtime: isomorphic
 * Governing contract: STA-3700; ADR 0140 (envelope and kinds); ADR 0328 (`create`).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Thrown by the Telegram bot module.
 *
 * @example
 * throw TelegramSecretTokenInvalidError.create();
 */
export class TelegramSecretTokenInvalidError extends Refusal({
  kind: ErrorKind.Unauthenticated,
  retryable: false,
}) {}
