/**
 * Stackra file contract:
 * Purpose: `isRequirementUrl`, whether an attested answer of the `url` kind is a full web address: it parses as a URL
 *          with the `https:` scheme and a host, as the server's `checkAnswer` asks.
 * Boundary: pure; the form's check before it submits. The server validates the answer again with the same rule.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3735.
 */

/** The schemes a requirement URL may use: `https:` only, as the server accepts. */
const SCHEMES = new Set(["https:"]);

/**
 * True when the value is a full web address.
 *
 * @example
 * isRequirementUrl("https://example.com/privacy"); // true
 * isRequirementUrl("example.com/privacy"); // false
 *
 * @param value - the typed answer
 * @returns whether it is an `https:` URL with a host
 */
export function isRequirementUrl(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed === "") return false;
  try {
    const url = new URL(trimmed);
    return SCHEMES.has(url.protocol) && url.hostname !== "";
  } catch {
    // Not a URL at all.
    return false;
  }
}
