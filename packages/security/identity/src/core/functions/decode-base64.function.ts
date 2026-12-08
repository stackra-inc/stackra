/**
 * Stackra file contract:
 * Purpose: `decodeBase64`: base64 in either alphabet (standard, as App Attest's key ids and objects come, or url-safe),
 *          with or without padding, to bytes; null when it is not base64.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

/** The decoded bytes, or null for text that is not base64. */
export function decodeBase64(text: string): Uint8Array | null {
  if (!/^[A-Za-z0-9+/_-]*={0,2}$/.test(text)) {
    return null;
  }
  try {
    const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/").replace(/=+$/, ""));
    return Uint8Array.from(binary, (character) => character.codePointAt(0) ?? 0);
  } catch {
    return null;
  }
}
