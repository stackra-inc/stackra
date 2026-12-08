/**
 * Stackra file contract:
 * Purpose: `TurnstileTimeoutError`, what `waitForToken` and `waitForTurnstileToken` reject with when Cloudflare's token
 *          did not arrive in time, so a caller can tell it from any other failure and handle it quietly (STA-3681).
 * Boundary: an `Error` with a stable `code`; its message is for developers, never shown to a person.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3681.
 */

/** The wait for a Turnstile token ran out. */
export class TurnstileTimeoutError extends Error {
  /** A stable code to match on: `turnstile_timeout`. */
  readonly code = "turnstile_timeout";

  /**
   * @param timeoutMs - How long the caller waited, in milliseconds, for the message.
   */
  constructor(readonly timeoutMs: number) {
    super(`The Turnstile token did not arrive within ${timeoutMs} ms`);
    this.name = "TurnstileTimeoutError";
  }
}
