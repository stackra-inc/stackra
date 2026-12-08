/**
 * Stackra file contract:
 * Purpose: `TurnstileHandle`, what a web `Turnstile`'s `ref` holds: a submit waits quietly for the token
 *          (`waitForToken`) instead of showing an error while the invisible check is still finishing (STA-3681).
 * Boundary: types only; not a public import path of its own, exported through `./react`.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3681.
 */

/** The imperative side of a web Turnstile. */
export interface TurnstileHandle {
  /**
   * Resolves with the current token, at once when there is one, else as soon as the check passes. Rejects with a
   * `TurnstileTimeoutError` after `timeoutMs` (5000 by default), so the caller can keep its button busy and then
   * show its own quiet message.
   */
  waitForToken: (timeoutMs?: number) => Promise<string>;
  /** The current token, or `undefined` before the check passes, after it expires or after an error. */
  getToken: () => string | undefined;
  /** Clears the token and runs the check again (after a failed post, say). */
  reset: () => void;
  /** Runs the check now; needed only with `execution` `execute`. */
  execute: () => void;
}
