/**
 * Stackra file contract:
 * Purpose: `isSafeHref(href)`, true for a link a part may open for a person: an `https:` URL, or a path on the app's
 *          own origin, read after backslashes become slashes (so never `//host` or `/\host`), with no whitespace or
 *          control character; never `javascript:`, `data:` or another scheme.
 * Boundary: pure. A part that draws a caller's or a model's link checks it here first and draws plain text when it
 *           fails, so a link never runs script or leaves the origin unseen.
 * Runtime: isomorphic
 * Governing contract: the assistant kit review (L11); ADR 0538 (amendment of 2026-12-05).
 */

/** True for whitespace or a control character, which a URL parser may drop. */
const isUnsafe = (character: string): boolean => {
  const code = character.codePointAt(0) ?? 0;
  return code <= 0x20 || code === 0x7f;
};

/**
 * True when `href` is safe to open.
 *
 * @example
 * isSafeHref("https://example.com/a"); // true
 * isSafeHref("/\\evil.example"); // false
 */
export function isSafeHref(href: string): boolean {
  if ([...href].some(isUnsafe)) return false;
  const normal = href.replaceAll("\\", "/");
  if (normal.startsWith("/")) {
    // An encoded slash or backslash (`/%2F/host`) is refused; decoded once, the path must still keep to the origin.
    if (/%(?:2f|5c)/i.test(href)) return false;
    try {
      const decoded = decodeURIComponent(href).replaceAll("\\", "/");
      return !normal.startsWith("//") && !decoded.startsWith("//") && ![...decoded].some(isUnsafe);
    } catch {
      return false;
    }
  }
  if (!normal.startsWith("https://") || href.includes("\\")) return false;
  try {
    return new URL(href).hostname !== "";
  } catch {
    return false;
  }
}
