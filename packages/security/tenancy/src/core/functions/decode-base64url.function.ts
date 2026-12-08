/**
 * Stackra file contract:
 * Purpose: `decodeBase64url`, unpadded base64url text as bytes: a root key version's value and the parts of a wrapped
 *          tenant data key.
 * Boundary: pure; `atob` only. Text with a character outside the base64url alphabet (padding included) answers
 *           `undefined`, never a partial result, and the text is never echoed into an error.
 * Runtime: isomorphic
 * Governing contract: RFC 4648 section 5 (base64url); ADR 0188 (amendment of 2026-12-08).
 */

/** The base64url alphabet, unpadded. */
const ALPHABET = /^[A-Za-z0-9_-]*$/u;

/**
 * The bytes `text` encodes, or `undefined` when it is not unpadded base64url.
 * @example
 * decodeBase64url("-_8"); // Uint8Array [251, 255]
 */
export function decodeBase64url(text: string): Uint8Array<ArrayBuffer> | undefined {
  if (!ALPHABET.test(text) || text.length % 4 === 1) return undefined;
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1)
    bytes[index] = binary.codePointAt(index) ?? 0;
  return bytes;
}
