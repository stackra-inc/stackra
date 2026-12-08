/**
 * Stackra file contract:
 * Purpose: `TelegramApiError`, Telegram's Bot API answered `ok: false` or could not be reached: the method called, the
 *          HTTP status and Telegram's own description.
 * Boundary: a refusal (`unavailable`, retryable when Telegram says to retry or is unreachable). The bot token is
 *           never in it: the method is the Bot API method name only (`sendMessage`), never the URL.
 * Runtime: isomorphic
 * Governing contract: STA-3700; ADR 0140 (envelope and kinds); https://core.telegram.org/bots/api#making-requests
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Thrown by `FetchTelegramBotApiDriver`.
 *
 * @example
 * throw TelegramApiError.create({ method: "setWebhook", status: 400, description: "bad webhook: HTTPS url must be provided" });
 */
export class TelegramApiError extends Refusal({
  kind: ErrorKind.Unavailable,
  retryable: true,
}) {
  /** The Bot API method, e.g. `sendMessage`. */
  method!: string;

  /** The HTTP status; 0 when Telegram could not be reached. */
  status!: number;

  /** Telegram's description of the error, when it sent one. */
  description?: string;
}
