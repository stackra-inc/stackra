/**
 * Stackra file contract:
 * Purpose: `sha256Hex(text)`, the SHA-256 of a text's UTF-8 bytes as lower-case hex: the digest `runway secrets ensure`
 *          prints for a `digest: sha256` secret (STA-4008), equal to `printf %s "$VALUE" | shasum -a 256`, so a token
 *          can be pinned in a reviewed file by its hash (the turbo cache's `TURBO_CACHE_TOKENS`, STA-3969).
 * Boundary: pure Web Crypto; the input is never logged or kept, only its digest is answered.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09: digests); ADR 0026 (amendment of 2026-12-09: scoped cache
 *                     tokens); ADR 0173; STA-4008.
 */

/**
 * The SHA-256 of `text`, hex.
 *
 * @example
 * await sha256Hex("abc"); // "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
 */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
