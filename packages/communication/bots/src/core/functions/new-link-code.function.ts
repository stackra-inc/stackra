/**
 * Stackra file contract:
 * Purpose: `newLinkCode`, a fresh one-time link code: 32 random bytes from the platform's CSPRNG, in base64url
 *          (43 characters).
 * Boundary: a pure function over `crypto.getRandomValues`. The code leaves only in the bot's button; it is never
 *           stored (only its hash), logged or audited.
 * Runtime: isomorphic
 * Governing contract: STA-3700 (one-time code linking).
 */
import { base64url } from "#core/functions/base64url.function";

/** The length of a code in random bytes: 256 bits, far beyond guessing within its ten minutes. */
const CODE_BYTES = 32;

/**
 * A new code, in clear for the button only.
 *
 * @example
 * const code = newLinkCode(); // "Jx3…" (43 characters)
 */
export function newLinkCode(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(CODE_BYTES)));
}
