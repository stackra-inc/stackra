/**
 * Stackra file contract:
 * Purpose: `encodeBase64url`, bytes as unpadded base64url text, for the parts of a wrapped tenant data key.
 * Boundary: pure; `btoa` only, so it runs on Node, workerd and a browser alike.
 * Runtime: isomorphic
 * Governing contract: RFC 4648 section 5 (base64url); ADR 0188 (amendment of 2026-12-08).
 */

/**
 * The unpadded base64url text of `bytes`.
 * @example
 * encodeBase64url(new Uint8Array([251, 255])); // "-_8"
 */
export function encodeBase64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCodePoint(byte);
  return btoa(binary).replace(/=+$/u, "").replaceAll("+", "-").replaceAll("/", "_");
}
