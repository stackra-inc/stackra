/**
 * Stackra file contract:
 * Purpose: `isAppPath(value)`, true for a path on the app's own origin (`/orders/1042`): one leading `/`, read after
 *          every backslash is turned into a slash, so neither `//evil.example` nor `/\evil.example` passes.
 * Boundary: pure. Browsers parse `\` as `/` in an `https:` URL, so `/\host` would leave the origin; the check normalises
 *           first and refuses whitespace and control characters, which a parser may strip. It does not decide whether
 *           the path exists: the host's router does. A percent-encoded slash or backslash is refused, and the path is
 *           decoded once and checked again, so `/%2F/evil.example` cannot pass either.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (amendment of 2026-12-05: `data:` and `javascript:` links stay refused).
 */

/** True for whitespace or a control character, which a URL parser may drop or reinterpret. */
const isUnsafe = (character: string): boolean => {
  const code = character.codePointAt(0) ?? 0;
  return code <= 0x20 || code === 0x7f;
};

/** A percent-encoded slash or backslash, in either case. */
const ENCODED_SEPARATOR = /%(?:2f|5c)/i;

/**
 * True when `value` is a path on the app's own origin.
 *
 * @example
 * isAppPath("/orders/1042"); // true
 * isAppPath("/\\evil.example"); // false
 */
export function isAppPath(value: string): boolean {
  // An encoded slash or backslash (`/%2F/host`, `/%5Chost`) is how a path sneaks past the check below: refused.
  if (ENCODED_SEPARATOR.test(value)) return false;
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return false;
  }
  // Decoded once, the path must pass the same rule again, so no encoding hides a host or a control character.
  return [value, decoded].every((path) => {
    if ([...path].some(isUnsafe)) return false;
    const normal = path.replaceAll("\\", "/");
    return normal.startsWith("/") && !normal.startsWith("//");
  });
}
