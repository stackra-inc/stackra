/**
 * Stackra file contract:
 * Purpose: `isHttpsLink(value)`, true for an absolute `https:` URL that a browser reads as written: no whitespace,
 *          control character or backslash, and a host.
 * Boundary: pure; it parses with the WHATWG `URL`. Which `https:` hosts a page may open is the host's choice (an
 *           allow-list), not this check's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (amendment of 2026-12-05: `data:` and `javascript:` links stay refused).
 */

/** True for whitespace or a control character or a backslash, which a URL parser may drop or reinterpret. */
const isUnsafe = (character: string): boolean => {
  const code = character.codePointAt(0) ?? 0;
  return code <= 0x20 || code === 0x7f || character === "\\";
};

/**
 * True when `value` is an `https:` URL with a host.
 *
 * @example
 * isHttpsLink("https://help.example.com/a"); // true
 * isHttpsLink("javascript:alert(1)"); // false
 */
export function isHttpsLink(value: string): boolean {
  if ([...value].some(isUnsafe) || !value.startsWith("https://")) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname !== "";
  } catch {
    return false;
  }
}
