/**
 * Stackra file contract:
 * Purpose: `TelegramAlreadyLinkedError`, the refusal when the code's Telegram account is already linked to another
 *          member (one account, one member).
 * Boundary: a refusal (`conflict`); code `telegram_already_linked`, derived from the class name; no details, so nothing
 *           of a code, a token or a Telegram id travels with it. The text is
 *           `bots::errors.telegram_already_linked.message`. The member must unlink it there first.
 * Runtime: isomorphic
 * Governing contract: STA-3700; ADR 0140 (envelope and kinds); ADR 0328 (`create`).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Thrown by the Telegram bot module.
 *
 * @example
 * throw TelegramAlreadyLinkedError.create();
 */
export class TelegramAlreadyLinkedError extends Refusal({
  kind: ErrorKind.Conflict,
  retryable: false,
}) {}
