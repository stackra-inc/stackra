/**
 * Stackra file contract:
 * Purpose: `IssuedLinkCode`, a link code just made for a chat: the code in clear (for the button only), the page that
 *          confirms it, and when it expires.
 * Boundary: a type only; the code is never stored, logged or audited.
 * Runtime: isomorphic
 * Governing contract: STA-3700.
 */

/** A new code. */
export interface IssuedLinkCode {
  /** The code in clear. */
  readonly code: string;

  /** The confirm page with the code appended, or empty when `BotsConfig.telegramLinkUrl` is unset. */
  readonly confirmUrl: string;

  /** When it stops working. */
  readonly expiresAt: Date;
}
