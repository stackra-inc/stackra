/**
 * Stackra file contract:
 * Purpose: `isAppPath(value)`, true for a path on the app's own origin (`/orders/1042`): one leading `/`, read after
 *          every backslash is turned into a slash, so neither `//evil.example` nor `/\evil.example` passes.
 * Boundary: pure. Browsers parse `\` as `/` in an `https:` URL, so `/\host` would leave the origin; the check normalises
 *           first and refuses whitespace and control characters, which a parser may strip. It does not decide whether
 *           the path exists: the host's router does.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (amendment of 2026-12-05: `data:` and `javascript:` links stay refused).
 */

/** True for whitespace or a control character, which a URL parser may drop or reinterpret. */
const isUnsafe = (character: string): boolean => {
  const code = character.codePointAt(0) ?? 0;
  return code <= 0x20 || code === 0x7f;
};

/**
 * True when `value` is a path on the app's own origin.
 *
 * @example
 * isAppPath("/orders/1042"); // true
 * isAppPath("/\\evil.example"); // false
 */
export function isAppPath(value: string): boolean {
  if ([...value].some(isUnsafe)) return false;
  const normal = value.replaceAll("\\", "/");
  return normal.startsWith("/") && !normal.startsWith("//");
}
