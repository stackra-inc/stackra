/**
 * Stackra file contract:
 * Purpose: `hashLinkCode`, the SHA-256 of a link code in base64url: what the store keeps and looks a code up by.
 * Boundary: a pure function over WebCrypto (`crypto.subtle`) and @stackra/support's `base64url`. A plain hash suffices:
 *           the code is 32 random bytes, so it cannot be guessed from its hash, and a stored hash links nobody.
 * Runtime: isomorphic
 * Governing contract: STA-3700 (the code is kept only as its hash).
 */
import { base64url } from "@stackra/support";

/**
 * The stored form of `code`.
 *
 * @example
 * await links.takeCode(await hashLinkCode(input.code), now, { singleUse: true });
 */
export async function hashLinkCode(code: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  return base64url.encode(digest);
}
