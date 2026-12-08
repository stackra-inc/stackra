/**
 * Stackra file contract:
 * Purpose: `TelegramOffError`, the refusal when the Telegram bot is switched off (`BotsConfig.telegramEnabled` is false
 *          or no bot token is set).
 * Boundary: a refusal (`failed_precondition`); code `telegram_off`, derived from the class name; no details, so nothing
 *           of a code, a token or a Telegram id travels with it. The text is `bots::errors.telegram_off.message`. The
 *           webhook answers it as not found, so a switched-off bot looks absent.
 * Runtime: isomorphic
 * Governing contract: STA-3700; ADR 0140 (envelope and kinds); ADR 0328 (`create`).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Thrown by the Telegram bot module.
 *
 * @example
 * throw TelegramOffError.create();
 */
export class TelegramOffError extends Refusal({
  kind: ErrorKind.FailedPrecondition,
  retryable: false,
}) {}
