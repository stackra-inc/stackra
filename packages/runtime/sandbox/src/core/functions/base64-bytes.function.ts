/**
 * Stackra file contract:
 * Purpose: `base64Bytes(text)`, the bytes of a base64 text (standard alphabet, whitespace ignored), for the container
 *          drivers that read a file as the output of `base64` inside the sandbox.
 * Boundary: pure and web-standard (`atob`), so it runs on every target.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 2: files).
 */

/**
 * The bytes `text` encodes.
 *
 * @example
 * base64Bytes("aGk=\n"); // Uint8Array [104, 105]
 */
export function base64Bytes(text: string): Uint8Array {
  const binary = atob(text.replaceAll(/\s+/g, ""));
  const bytes = new Uint8Array(binary.length);
  // oxlint-disable-next-line unicorn/prefer-code-point -- a binary string: every character is one byte, so the code unit is the byte
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
