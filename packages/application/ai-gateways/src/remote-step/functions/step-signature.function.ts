/**
 * Stackra file contract:
 * Purpose: `stepSignature(key, time, body)`, the remote step's signature: HMAC SHA-256 of `<time>.<body>`, hex.
 * Boundary: Web Crypto only (isomorphic); the body is signed, never logged.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */

/**
 * The hex signature of `body` at `time`.
 *
 * @example
 * const signature = await stepSignature(key, "1733389200", body);
 */
export async function stepSignature(key: CryptoKey, time: string, body: string): Promise<string> {
  const mac = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${time}.${body}`),
  );
  return [...new Uint8Array(mac)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
