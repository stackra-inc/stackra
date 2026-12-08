/**
 * Stackra file contract:
 * Purpose: `sha256`: the SHA-256 of bytes or of a text's UTF-8.
 * Boundary: Web Crypto only.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

/** The SHA-256 digest of `data` (a text is hashed as UTF-8). */
export async function sha256(data: Uint8Array | string): Promise<Uint8Array> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}
