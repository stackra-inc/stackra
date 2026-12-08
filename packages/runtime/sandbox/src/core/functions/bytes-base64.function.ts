/**
 * Stackra file contract:
 * Purpose: `bytesBase64(bytes)`, the standard base64 text of some bytes, for the container drivers that write a file
 *          through `base64 -d` inside the sandbox or hand it to a provider API as base64.
 * Boundary: pure and web-standard (`btoa`), so it runs on every target; it builds the binary string in slices so a
 *           large file never overflows the call stack.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 2: files).
 */

/** The bytes turned into one binary string at a time. */
const SLICE = 0x80_00;

/**
 * The base64 of `bytes`.
 *
 * @example
 * bytesBase64(new TextEncoder().encode("hi")); // "aGk="
 */
export function bytesBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let start = 0; start < bytes.byteLength; start += SLICE) {
    // oxlint-disable-next-line unicorn/prefer-code-point -- a binary string: every character is one byte, so the code unit is the byte
    binary += String.fromCharCode(...bytes.subarray(start, start + SLICE));
  }
  return btoa(binary);
}
