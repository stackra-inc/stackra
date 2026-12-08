/**
 * Stackra file contract:
 * Purpose: `base64url`, bytes as unpadded base64url text (RFC 4648 section 5), the form link codes and their hashes
 *          take, so they are safe in a URL and a Telegram button.
 * Boundary: a pure function over `btoa`, available in every runtime the package targets (Node 22, Workers, browsers).
 * Runtime: isomorphic
 * Governing contract: STA-3700; RFC 4648 (section 5).
 */

/**
 * `bytes` in base64url, without padding.
 *
 * @example
 * base64url(new Uint8Array([251, 255])); // "-_8"
 */
export function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCodePoint(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
